import glob from 'fast-glob';
import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { CoverageParser } from '../parsers/CoverageParser';
import {
    type CoverageReport,
    type FileCoverage,
    type FrameworkDetectionResult,
    ProjectType,
    TestFramework,
} from '../types/Coverage';
import type { ConfigurationService } from './ConfigurationService';
import { FrameworkDetectionService } from './FrameworkDetectionService';
import type { LoggingService } from './LoggingService';

/** Which report files exist, and which ones were looked for, in the last refresh. */
export interface CoverageDiscovery {
    foundReportPaths: string[];
    searchedReportPaths: string[];
}

export class CoverageProvider implements vscode.Disposable {
    private coverageReport: CoverageReport | null = null;
    private refreshTimer: NodeJS.Timeout | null = null;
    private readonly parser: CoverageParser;
    private readonly frameworkDetection: FrameworkDetectionService;
    private lastDiscovery: CoverageDiscovery = {
        foundReportPaths: [],
        searchedReportPaths: [],
    };
    private lastFrameworkDetection: FrameworkDetectionResult | null = null;

    constructor(
        private configService: ConfigurationService,
        private loggingService?: LoggingService
    ) {
        this.parser = new CoverageParser(this.loggingService);
        this.frameworkDetection = new FrameworkDetectionService(this.loggingService);
        this.startAutoRefresh();
    }

    public async getCoverageForFile(filePath: string): Promise<FileCoverage | null> {
        if (!this.coverageReport) {
            await this.refreshCoverage();
        }

        if (!this.coverageReport) {
            return null;
        }

        return this.findCoverageEntry(filePath) || null;
    }

    public async refreshCoverage(): Promise<void> {
        try {
            this.loggingService?.info('Refreshing coverage data');

            const workspaceFolders = vscode.workspace.workspaceFolders;
            if (!workspaceFolders || workspaceFolders.length === 0) {
                this.loggingService?.warn('No workspace folders found');
                this.lastDiscovery = { foundReportPaths: [], searchedReportPaths: [] };
                return;
            }

            // Detect framework for the first workspace folder
            const frameworkDetection =
                workspaceFolders.length > 0
                    ? await this.frameworkDetection.detectFramework(workspaceFolders[0])
                    : {
                          projectType: ProjectType.Unknown,
                          testFramework: TestFramework.Unknown,
                          confidence: 0,
                          detectedFrom: [],
                      };

            const files = new Map<string, FileCoverage>();
            let coverageFilesFound = 0;
            const foundReportPaths: string[] = [];
            const searchedReportPaths: string[] = [];

            // Remembered even when no report is found, so the "generate coverage" guidance can
            // name the right command for this project.
            this.lastFrameworkDetection = frameworkDetection;

            for (const folder of workspaceFolders) {
                for (const configuredPath of this.configService.getCoverageFiles()) {
                    searchedReportPaths.push(
                        this.normalizePath(path.join(folder.uri.fsPath, configuredPath))
                    );
                }

                const coverageFiles = await this.findCoverageFiles(folder);
                coverageFilesFound += coverageFiles.length;
                foundReportPaths.push(...coverageFiles.map(file => this.normalizePath(file)));

                for (const coverageFile of coverageFiles) {
                    try {
                        const coverageData = await this.parseCoverageFile(coverageFile);
                        for (const [filePath, coverage] of coverageData) {
                            // Reports mix absolute paths, project-relative paths and
                            // file:// URLs - resolve them all against the workspace root
                            // so the same file only produces one cache entry.
                            const canonicalPath = this.canonicalCoveragePath(
                                filePath,
                                folder.uri.fsPath
                            );
                            this.mergeCoverageEntry(files, canonicalPath, coverage);
                        }
                    } catch (error) {
                        this.loggingService?.error(
                            `Failed to parse coverage file: ${coverageFile}`,
                            error
                        );
                    }
                }
            }

            if (coverageFilesFound === 0) {
                this.loggingService?.warn('No coverage files found');
                this.lastDiscovery = { foundReportPaths: [], searchedReportPaths };
                this.coverageReport = null;
                return;
            }

            this.lastDiscovery = { foundReportPaths, searchedReportPaths };
            this.coverageReport = {
                files,
                timestamp: new Date(),
                projectType: frameworkDetection.projectType,
                testFramework: frameworkDetection.testFramework,
                frameworkDetection,
            };

            this.loggingService?.info(
                `Coverage data refreshed. Found coverage for ${files.size} files`
            );
        } catch (error) {
            this.loggingService?.error('Failed to refresh coverage data', error);
            throw error;
        }
    }

    private async findCoverageFiles(folder: vscode.WorkspaceFolder): Promise<string[]> {
        const coverageFiles = this.configService.getCoverageFiles();
        const foundFiles: string[] = [];

        for (const coverageFile of coverageFiles) {
            const fullPath = path.join(folder.uri.fsPath, coverageFile);

            try {
                await fs.promises.stat(fullPath);
                foundFiles.push(fullPath);
                this.loggingService?.info(`Found coverage file: ${fullPath}`);
            } catch {
                // File doesn't exist, try glob pattern
                try {
                    // fast-glob requires forward slashes, also on Windows
                    const globPattern = path
                        .join(folder.uri.fsPath, coverageFile)
                        .replace(/\\/g, '/');
                    const matches = await glob(globPattern, { onlyFiles: true });
                    if (matches.length > 0) {
                        foundFiles.push(...matches);
                        this.loggingService?.info(
                            `Found coverage files via glob: ${matches.join(', ')}`
                        );
                    }
                } catch (globError) {
                    this.loggingService?.failure(
                        `Failed to search for coverage files with pattern ${coverageFile}`,
                        globError
                    );
                }
            }
        }

        const uniqueFiles = [...new Set(foundFiles)];
        this.loggingService?.info(`Total coverage files found: ${uniqueFiles.length}`);
        return uniqueFiles;
    }

    private async parseCoverageFile(filePath: string): Promise<Map<string, FileCoverage>> {
        try {
            const content = await fs.promises.readFile(filePath, 'utf8');
            const extension = path.extname(filePath).toLowerCase();
            const fileName = path.basename(filePath);

            this.loggingService?.info(`Parsing coverage file: ${fileName}`);

            switch (extension) {
                case '.json':
                    if (fileName.includes('coverage-summary')) {
                        return this.parser.parseCoverageSummaryJson(content);
                    } else if (fileName.includes('v8-final')) {
                        return this.parser.parseV8Coverage(content);
                    } else {
                        return this.parser.parseJsonCoverage(content);
                    }
                case '.info':
                    return this.parser.parseLcovCoverage(content);
                case '.html':
                    return this.parser.parseHtmlCoverage(content);
                default:
                    throw new Error(`Unsupported coverage file format: ${extension}`);
            }
        } catch (error) {
            this.loggingService?.error(`Failed to parse coverage file ${filePath}`, error);
            throw error;
        }
    }

    public getFrameworkDetection(): FrameworkDetectionService {
        return this.frameworkDetection;
    }

    private normalizePath(filePath: string): string {
        return path.normalize(filePath).replace(/\\/g, '/');
    }

    /**
     * Merge coverage from multiple report formats.
     * Reports that carry per-line detail (Istanbul `coverage-final.json`, LCOV `DA:`
     * records) win over aggregate-only reports (Jest `coverage-summary.json`) so that
     * hover and gutter decorations keep their line data regardless of file order.
     */
    private mergeCoverageEntry(
        target: Map<string, FileCoverage>,
        filePath: string,
        coverage: FileCoverage
    ): void {
        const existing = target.get(filePath);

        if (existing && existing.lines.details.length > 0 && coverage.lines.details.length === 0) {
            return;
        }

        target.set(filePath, coverage);
    }

    /**
     * Resolve the coverage entry for a file.
     * Coverage reports mix absolute and project-relative paths (LCOV usually writes
     * `src/foo.ts` while Istanbul writes the absolute path), so several strategies
     * are tried from most to least specific.
     */
    private findCoverageEntry(filePath: string): FileCoverage | undefined {
        if (!this.coverageReport) {
            return undefined;
        }

        const targetLower = this.comparablePath(filePath);

        // 1. Exact match
        const exact = this.coverageReport.files.get(this.normalizePath(filePath));
        if (exact) {
            return exact;
        }

        let basenameMatch: FileCoverage | undefined;
        const targetBasename = this.basenameOf(targetLower);

        for (const [reportPath, coverage] of this.coverageReport.files) {
            const reportLower = this.comparablePath(reportPath);

            if (reportLower === targetLower) {
                return coverage;
            }

            // 2. Suffix match: one path is the tail of the other
            if (
                targetLower.endsWith(`/${reportLower}`) ||
                reportLower.endsWith(`/${targetLower}`)
            ) {
                return coverage;
            }

            // 3. Weakest fallback: same file name
            if (this.basenameOf(reportLower) === targetBasename) {
                basenameMatch = coverage;
            }
        }

        return basenameMatch;
    }

    /**
     * Normalized, case-insensitive form used for path comparison:
     * `file:///c:/project/src/a.ts` and `C:\\project\\src\\a.ts` become equal.
     */
    private comparablePath(filePath: string): string {
        let value = filePath.replace(/\\/g, '/');

        if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) {
            value = value.replace(/^[a-z][a-z0-9+.-]*:\/+/i, '');
        }

        try {
            value = decodeURIComponent(value);
        } catch {
            // Keep the raw value when it contains malformed escape sequences
        }

        return value.toLowerCase();
    }

    private basenameOf(normalizedPath: string): string {
        const segments = normalizedPath.split('/');
        return segments[segments.length - 1] || normalizedPath;
    }

    /**
     * Turn whatever a coverage report uses as a file key into an absolute,
     * forward-slash path so that every format ends up on the same cache entry.
     */
    private canonicalCoveragePath(filePath: string, workspaceRoot: string): string {
        let value = filePath.replace(/\\/g, '/');

        const uriMatch = value.match(/^([a-z][a-z0-9+.-]*):\/\/(.*)$/i);
        if (uriMatch) {
            const [, scheme, rest] = uriMatch;
            value = scheme.toLowerCase() === 'file' ? rest : `${scheme}:/${rest}`;

            try {
                value = decodeURIComponent(value);
            } catch {
                // Keep the raw value for malformed escape sequences
            }
        }

        if (path.isAbsolute(value)) {
            return this.normalizePath(value);
        }

        return this.normalizePath(path.resolve(workspaceRoot, value));
    }

    private startAutoRefresh(): void {
        // Auto-refresh is now handled by file save events and manual refresh
        // Remove the timer-based auto-refresh to improve performance
        if (this.refreshTimer) {
            clearInterval(this.refreshTimer);
            this.refreshTimer = null;
        }
    }

    public getCoverageReport(): CoverageReport | null {
        return this.coverageReport;
    }

    /** Report files that were found, and the paths that were probed, in the last refresh. */
    public getLastDiscovery(): CoverageDiscovery {
        return this.lastDiscovery;
    }

    /** Framework detection from the last refresh, available even when no report was found. */
    public getLastFrameworkDetection(): FrameworkDetectionResult | null {
        return this.lastFrameworkDetection;
    }

    public dispose(): void {
        if (this.refreshTimer) {
            clearInterval(this.refreshTimer);
            this.refreshTimer = null;
        }
    }
}
