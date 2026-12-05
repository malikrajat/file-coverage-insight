import * as path from 'path';
import type { ErrorHandlingService } from '../services/ErrorHandlingService';
import type { LoggingService } from '../services/LoggingService';
import type { FileCoverage, LineCoverage, LineDetail } from '../types/Coverage';

export class CoverageParser {
    private loggingService?: LoggingService;
    private errorHandlingService?: ErrorHandlingService;

    constructor(loggingService?: LoggingService, errorHandlingService?: ErrorHandlingService) {
        this.loggingService = loggingService;
        this.errorHandlingService = errorHandlingService;
    }

    public parseJsonCoverage(content: string, filePath?: string): Map<string, FileCoverage> {
        const parseFunction = () => {
            const data = JSON.parse(content);
            const files = new Map<string, FileCoverage>();

            // Handle Istanbul/NYC JSON format
            if (data && typeof data === 'object') {
                for (const [filePathKey, fileData] of Object.entries(data)) {
                    if (this.isValidFileData(fileData)) {
                        const coverage = this.parseIstanbulFileData(filePathKey, fileData as any);
                        if (coverage) {
                            files.set(this.normalizePath(filePathKey), coverage);
                        }
                    }
                }
            }

            return files;
        };

        if (this.errorHandlingService) {
            const result = this.errorHandlingService.safeExecuteSync(
                parseFunction,
                {
                    operation: 'parse JSON coverage',
                    filePath,
                    additionalInfo: { contentLength: content.length },
                },
                new Map<string, FileCoverage>()
            );
            return result || new Map<string, FileCoverage>();
        } else {
            // Fallback when no error handling service is provided (e.g., in tests)
            try {
                return parseFunction();
            } catch (error) {
                this.loggingService?.error('Failed to parse JSON coverage', error);
                return new Map<string, FileCoverage>();
            }
        }
    }

    public parseLcovCoverage(content: string): Map<string, FileCoverage> {
        const files = new Map<string, FileCoverage>();
        const records = this.parseLcovRecords(content);

        for (const record of records) {
            if (record.file) {
                const coverage = this.parseLcovRecord(record);
                if (coverage) {
                    files.set(this.normalizePath(record.file), coverage);
                }
            }
        }

        return files;
    }

    public parseHtmlCoverage(content: string): Map<string, FileCoverage> {
        // This is a simplified HTML parser for coverage reports
        // In a real implementation, you might want to use a proper HTML parser
        const files = new Map<string, FileCoverage>();

        try {
            // Extract coverage data from HTML tables or JSON embedded in HTML
            const jsonMatch = content.match(/window\.__coverage__\s*=\s*({.*?});/s);
            if (jsonMatch) {
                return this.parseJsonCoverage(jsonMatch[1]);
            }

            // Fallback: parse HTML tables (simplified)
            const tableRows = content.match(/<tr[^>]*>.*?<\/tr>/gs) || [];

            for (const row of tableRows) {
                const coverage = this.parseHtmlTableRow(row);
                if (coverage) {
                    files.set(this.normalizePath(coverage.filePath), coverage);
                }
            }
        } catch (error) {
            this.loggingService?.error('Failed to parse HTML coverage', error);
        }

        return files;
    }

    private isValidFileData(data: any): boolean {
        return (
            data && typeof data === 'object' && (data.s || data.f || data.b || data.statementMap)
        );
    }

    private parseIstanbulFileData(filePath: string, data: any): FileCoverage | null {
        try {
            const statements = this.calculateCoverage(data.s || {});
            const functions = this.calculateCoverage(data.f || {});
            const branches = this.calculateBranchCoverage(data.b || {});
            const lines = this.calculateLineCoverage(data.s || {}, data.statementMap || {});

            return {
                filePath,
                lines,
                functions,
                branches,
                statements,
            };
        } catch (error) {
            this.loggingService?.error(`Failed to parse Istanbul data for ${filePath}`, error);
            return null;
        }
    }

    private calculateCoverage(data: Record<string, number>): {
        total: number;
        covered: number;
        percentage: number;
    } {
        const total = Object.keys(data).length;
        const covered = Object.values(data).filter(count => count > 0).length;
        const percentage = total > 0 ? Math.round((covered / total) * 100) : 0;

        return { total, covered, percentage };
    }

    private calculateBranchCoverage(data: Record<string, number[]>): {
        total: number;
        covered: number;
        percentage: number;
    } {
        let total = 0;
        let covered = 0;

        for (const branches of Object.values(data)) {
            if (Array.isArray(branches)) {
                total += branches.length;
                covered += branches.filter(count => count > 0).length;
            }
        }

        const percentage = total > 0 ? Math.round((covered / total) * 100) : 0;
        return { total, covered, percentage };
    }

    private calculateLineCoverage(
        statements: Record<string, number>,
        statementMap: Record<string, any>
    ): LineCoverage {
        const lineMap = new Map<number, { count: number; covered: boolean }>();

        for (const [stmtId, count] of Object.entries(statements)) {
            const stmt = statementMap[stmtId];
            if (stmt?.start?.line) {
                const lineNumber = stmt.start.line;
                const existing = lineMap.get(lineNumber);

                if (!existing || count > existing.count) {
                    lineMap.set(lineNumber, {
                        count,
                        covered: count > 0,
                    });
                }
            }
        }

        const details: LineDetail[] = Array.from(lineMap.entries()).map(([line, data]) => ({
            line,
            count: data.count,
            covered: data.covered,
        }));

        const total = lineMap.size;
        const covered = Array.from(lineMap.values()).filter(data => data.covered).length;
        const percentage = total > 0 ? Math.round((covered / total) * 100) : 0;

        return { total, covered, percentage, details };
    }

    private parseLcovRecords(content: string): any[] {
        const records: any[] = [];
        const lines = content.split('\n');
        let currentRecord: any = {};

        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) {
                continue;
            }

            if (trimmed === 'end_of_record') {
                if (currentRecord.file) {
                    records.push(currentRecord);
                }
                currentRecord = {};
                continue;
            }

            const [key, value] = trimmed.split(':', 2);
            if (!key || value === undefined) {
                continue;
            }

            switch (key) {
                case 'SF':
                    currentRecord.file = value;
                    break;
                case 'DA': {
                    // DA:<line number>,<execution count>[,<checksum>]
                    const [lineNumber, hits] = value.split(',');
                    const parsedLine = parseInt(lineNumber, 10);
                    if (!Number.isNaN(parsedLine)) {
                        if (!currentRecord.lineData) {
                            currentRecord.lineData = [];
                        }
                        currentRecord.lineData.push({
                            line: parsedLine,
                            hits: parseInt(hits, 10) || 0,
                        });
                    }
                    break;
                }
                case 'LF':
                    currentRecord.linesFound = parseInt(value, 10);
                    break;
                case 'LH':
                    currentRecord.linesHit = parseInt(value, 10);
                    break;
                case 'FNF':
                    currentRecord.functionsFound = parseInt(value, 10);
                    break;
                case 'FNH':
                    currentRecord.functionsHit = parseInt(value, 10);
                    break;
                case 'BRF':
                    currentRecord.branchesFound = parseInt(value, 10);
                    break;
                case 'BRH':
                    currentRecord.branchesHit = parseInt(value, 10);
                    break;
            }
        }

        return records;
    }

    private parseLcovRecord(record: any): FileCoverage | null {
        try {
            const details: LineDetail[] = (record.lineData || []).map(
                (line: { line: number; hits: number }) => ({
                    line: line.line,
                    count: line.hits,
                    covered: line.hits > 0,
                })
            );

            // Prefer the DA records when the summary counters are missing
            const derivedTotal = details.length;
            const derivedCovered = details.filter(detail => detail.covered).length;

            const linesFound = Number.isFinite(record.linesFound)
                ? record.linesFound
                : derivedTotal;
            const linesHit = Number.isFinite(record.linesHit) ? record.linesHit : derivedCovered;

            const lines = {
                total: linesFound || 0,
                covered: linesHit || 0,
                percentage: linesFound > 0 ? Math.round((linesHit / linesFound) * 100) : 0,
                details,
            };

            const functions = {
                total: record.functionsFound || 0,
                covered: record.functionsHit || 0,
                percentage:
                    record.functionsFound > 0
                        ? Math.round((record.functionsHit / record.functionsFound) * 100)
                        : 0,
            };

            const branches = {
                total: record.branchesFound || 0,
                covered: record.branchesHit || 0,
                percentage:
                    record.branchesFound > 0
                        ? Math.round((record.branchesHit / record.branchesFound) * 100)
                        : 0,
            };

            return {
                filePath: record.file,
                lines,
                functions,
                branches,
                statements: lines, // Use lines as statements for LCOV
            };
        } catch (error) {
            this.loggingService?.error(`Failed to parse LCOV record for ${record.file}`, error);
            return null;
        }
    }

    private parseHtmlTableRow(row: string): FileCoverage | null {
        // Simplified HTML parsing - in production, use a proper HTML parser
        const cellMatch = row.match(/<td[^>]*>(.*?)<\/td>/g);
        if (!cellMatch || cellMatch.length < 4) {
            return null;
        }

        try {
            const fileName = this.extractTextFromHtml(cellMatch[0]);
            const linePercentage = this.extractPercentage(cellMatch[1]);
            const functionPercentage = this.extractPercentage(cellMatch[2]);
            const branchPercentage = this.extractPercentage(cellMatch[3]);

            if (!fileName) {
                return null;
            }

            return {
                filePath: fileName,
                lines: { total: 0, covered: 0, percentage: linePercentage, details: [] },
                functions: { total: 0, covered: 0, percentage: functionPercentage },
                branches: { total: 0, covered: 0, percentage: branchPercentage },
                statements: { total: 0, covered: 0, percentage: linePercentage },
            };
        } catch (error) {
            this.loggingService?.error('Failed to parse HTML table row', error);
            return null;
        }
    }

    private extractTextFromHtml(html: string): string {
        return html.replace(/<[^>]*>/g, '').trim();
    }

    private extractPercentage(html: string): number {
        const text = this.extractTextFromHtml(html);
        const match = text.match(/(\d+(?:\.\d+)?)%/);
        return match ? parseFloat(match[1]) : 0;
    }

    private normalizePath(filePath: string): string {
        // V8 coverage reports use `file:///…` URLs as keys - keep them as URIs so that
        // they are not mangled by path normalization.
        if (/^[a-z][a-z0-9+.-]*:\/\//i.test(filePath)) {
            return filePath.replace(/\\/g, '/');
        }

        return path.normalize(filePath).replace(/\\/g, '/');
    }

    public parseCoverageSummaryJson(content: string): Map<string, FileCoverage> {
        try {
            const data = JSON.parse(content);
            const files = new Map<string, FileCoverage>();

            // Handle Jest coverage-summary.json format
            if (data && typeof data === 'object') {
                for (const [filePath, fileData] of Object.entries(data)) {
                    if (filePath === 'total') continue; // Skip total summary

                    if (this.isValidSummaryFileData(fileData)) {
                        const coverage = this.parseSummaryFileData(filePath, fileData as any);
                        if (coverage) {
                            files.set(this.normalizePath(filePath), coverage);
                        }
                    }
                }
            }

            return files;
        } catch (error) {
            this.loggingService?.error('Failed to parse coverage summary JSON', error);
            throw new Error('Invalid coverage summary JSON format');
        }
    }

    public parseV8Coverage(content: string): Map<string, FileCoverage> {
        try {
            const data = JSON.parse(content);
            const files = new Map<string, FileCoverage>();

            // Handle V8 coverage format
            if (Array.isArray(data)) {
                for (const fileData of data) {
                    if (fileData.url && fileData.functions) {
                        const coverage = this.parseV8FileData(fileData);
                        if (coverage) {
                            files.set(this.normalizePath(fileData.url), coverage);
                        }
                    }
                }
            }

            return files;
        } catch (error) {
            this.loggingService?.error('Failed to parse V8 coverage', error);
            throw new Error('Invalid V8 coverage format');
        }
    }

    private isValidSummaryFileData(data: any): boolean {
        return (
            data &&
            typeof data === 'object' &&
            (data.lines || data.functions || data.branches || data.statements)
        );
    }

    private parseSummaryFileData(filePath: string, data: any): FileCoverage | null {
        try {
            // coverage-summary.json only exposes aggregated counters, so there is
            // no per-line detail available for these entries.
            const lines = { ...this.parseSummaryMetric(data.lines), details: [] as LineDetail[] };
            const functions = this.parseSummaryMetric(data.functions);
            const branches = this.parseSummaryMetric(data.branches);
            const statements = this.parseSummaryMetric(data.statements);

            return {
                filePath,
                lines,
                functions,
                branches,
                statements,
            };
        } catch (error) {
            this.loggingService?.error(`Failed to parse summary data for ${filePath}`, error);
            return null;
        }
    }

    private parseSummaryMetric(metric: any): {
        total: number;
        covered: number;
        percentage: number;
    } {
        if (!metric || typeof metric !== 'object') {
            return { total: 0, covered: 0, percentage: 0 };
        }

        const total = metric.total || 0;
        const covered = metric.covered || 0;
        const percentage = total > 0 ? Math.round((covered / total) * 100) : 0;

        return { total, covered, percentage };
    }

    private parseV8FileData(data: any): FileCoverage | null {
        try {
            // V8 coverage is more complex - this is a simplified implementation
            // In a real implementation, you'd need to analyze the ranges and functions
            const functions = data.functions || [];
            const totalFunctions = functions.length;
            const coveredFunctions = functions.filter((fn: any) =>
                fn.ranges?.some((range: any) => range.count > 0)
            ).length;

            // Estimate line coverage from function coverage (simplified)
            const functionPercentage =
                totalFunctions > 0 ? Math.round((coveredFunctions / totalFunctions) * 100) : 0;

            return {
                filePath: data.url,
                lines: { total: 0, covered: 0, percentage: functionPercentage, details: [] }, // Simplified
                functions: {
                    total: totalFunctions,
                    covered: coveredFunctions,
                    percentage: functionPercentage,
                },
                branches: { total: 0, covered: 0, percentage: 0 }, // Would need detailed analysis
                statements: { total: 0, covered: 0, percentage: functionPercentage }, // Simplified
            };
        } catch (error) {
            this.loggingService?.error(`Failed to parse V8 data for ${data.url}`, error);
            return null;
        }
    }
}
