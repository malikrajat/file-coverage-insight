import { exec } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { promisify } from 'util';
import * as vscode from 'vscode';
import { type FileCoverage, TestFramework } from '../types/Coverage';
import type { ConfigurationService } from './ConfigurationService';
import type { FrameworkDetectionService } from './FrameworkDetectionService';
import type { LoggingService } from './LoggingService';

const execAsync = promisify(exec);

export interface FileCoverageResult {
    coverage: FileCoverage | null;
    success: boolean;
    error?: string;
    testsPassed: boolean;
    testResults?: {
        passed: number;
        failed: number;
        total: number;
        failedTests?: string[];
    };
}

export class FileCoverageExecutor implements vscode.Disposable {
    private debounceTimers = new Map<string, NodeJS.Timeout>();
    private runningExecutions = new Map<string, Promise<FileCoverageResult>>();
    private readonly DEBOUNCE_MS = 1000; // 1 second debounce

    constructor(
        private loggingService: LoggingService,
        private configService: ConfigurationService,
        private frameworkDetection: FrameworkDetectionService
    ) {}

    /**
     * Execute coverage for a specific file with debouncing
     */
    public async executeCoverageForFile(
        filePath: string,
        trigger: 'open' | 'change'
    ): Promise<FileCoverageResult> {
        const normalizedPath = path.normalize(filePath);

        // Clear existing debounce timer
        const existingTimer = this.debounceTimers.get(normalizedPath);
        if (existingTimer) {
            clearTimeout(existingTimer);
        }

        // Return existing execution if already running
        const existingExecution = this.runningExecutions.get(normalizedPath);
        if (existingExecution) {
            this.loggingService.debug(
                `Coverage execution already running for ${path.basename(filePath)}`
            );
            return existingExecution;
        }

        return new Promise(resolve => {
            const timer = setTimeout(async () => {
                this.debounceTimers.delete(normalizedPath);

                this.loggingService.info(
                    `Executing coverage for ${path.basename(filePath)} (trigger: ${trigger})`
                );

                const execution = this.performCoverageExecution(filePath);
                this.runningExecutions.set(normalizedPath, execution);

                try {
                    const result = await execution;
                    resolve(result);
                } finally {
                    this.runningExecutions.delete(normalizedPath);
                }
            }, this.DEBOUNCE_MS);

            this.debounceTimers.set(normalizedPath, timer);
        });
    }

    /**
     * Perform the actual coverage execution
     */
    private async performCoverageExecution(filePath: string): Promise<FileCoverageResult> {
        try {
            const workspaceFolder = vscode.workspace.getWorkspaceFolder(vscode.Uri.file(filePath));
            if (!workspaceFolder) {
                throw new Error('File is not in a workspace folder');
            }

            // Detect framework and get appropriate command
            const framework = await this.frameworkDetection.detectFramework(workspaceFolder);
            const command = this.buildCoverageCommand(
                filePath,
                workspaceFolder.uri.fsPath,
                framework
            );

            if (!command) {
                throw new Error('Could not determine coverage command for this file');
            }

            this.loggingService.info(`Running command: ${command}`);

            // Execute the coverage command
            const { stdout, stderr } = await execAsync(command, {
                cwd: workspaceFolder.uri.fsPath,
                timeout: 30000, // 30 second timeout
                env: { ...process.env, NODE_ENV: 'test' },
            });

            // Parse the results
            const result = await this.parseCoverageOutput(filePath, stdout, stderr, framework);

            if (result.success) {
                this.loggingService.info(
                    `Coverage completed for ${path.basename(filePath)}: ${result.coverage?.lines.percentage || 0}%`
                );
            } else {
                this.loggingService.failure(
                    `Coverage failed for ${path.basename(filePath)}: ${result.error}`
                );
            }

            return result;
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            this.loggingService.error(
                `Coverage execution failed for ${path.basename(filePath)}`,
                error
            );

            return {
                coverage: null,
                success: false,
                error: errorMessage,
                testsPassed: false,
            };
        }
    }

    /**
     * Build the appropriate coverage command based on the framework
     */
    private buildCoverageCommand(
        filePath: string,
        workspacePath: string,
        framework: any
    ): string | null {
        const relativePath = path.relative(workspacePath, filePath);
        const testFilePath = this.findTestFile(filePath, workspacePath);

        // Get custom command from configuration
        const customCommand = this.configService.getRunTestsCommand();
        if (customCommand) {
            return customCommand
                .replace(/\$\{file\}/g, relativePath)
                .replace(/\$\{testFile\}/g, testFilePath || relativePath);
        }

        // Build framework-specific commands
        switch (framework.testFramework) {
            case TestFramework.Jest:
                if (testFilePath) {
                    return `npx jest "${testFilePath}" --coverage --coverageReporters=json-summary --coverageDirectory=temp-coverage --collectCoverageFrom="${relativePath}"`;
                }
                return `npx jest --findRelatedTests "${relativePath}" --coverage --coverageReporters=json-summary --coverageDirectory=temp-coverage`;

            case TestFramework.Vitest:
                if (testFilePath) {
                    return `npx vitest run "${testFilePath}" --coverage --coverage.reporter=json-summary --coverage.reportsDirectory=temp-coverage`;
                }
                return `npx vitest run --coverage --coverage.reporter=json-summary --coverage.reportsDirectory=temp-coverage "${relativePath}"`;

            case TestFramework.Karma:
                return `npx karma start --single-run --coverage --coverageReporter.type=json-summary --coverageReporter.dir=temp-coverage`;

            default:
                // Try generic npm test with coverage
                return `npm test -- --coverage --coverageReporters=json-summary --coverageDirectory=temp-coverage "${relativePath}"`;
        }
    }

    /**
     * Find the corresponding test file for a source file
     */
    private findTestFile(filePath: string, workspacePath: string): string | null {
        const ext = path.extname(filePath);
        const baseName = path.basename(filePath, ext);
        const dirName = path.dirname(filePath);

        // Common test file patterns
        const testPatterns = [
            `${baseName}.test${ext}`,
            `${baseName}.spec${ext}`,
            `${baseName}.test.ts`,
            `${baseName}.spec.ts`,
            `${baseName}.test.js`,
            `${baseName}.spec.js`,
        ];

        // Check in same directory
        for (const pattern of testPatterns) {
            const testPath = path.join(dirName, pattern);
            try {
                if (fs.existsSync(testPath)) {
                    return path.relative(workspacePath, testPath);
                }
            } catch {
                // Ignore errors
            }
        }

        // Check in __tests__ directory
        const testsDir = path.join(dirName, '__tests__');
        for (const pattern of testPatterns) {
            const testPath = path.join(testsDir, pattern);
            try {
                if (fs.existsSync(testPath)) {
                    return path.relative(workspacePath, testPath);
                }
            } catch {
                // Ignore errors
            }
        }

        return null;
    }

    /**
     * Parse coverage output and extract results
     */
    private async parseCoverageOutput(
        filePath: string,
        stdout: string,
        stderr: string,
        framework: any
    ): Promise<FileCoverageResult> {
        try {
            // Look for temporary coverage files
            const workspaceFolder = vscode.workspace.getWorkspaceFolder(vscode.Uri.file(filePath));
            if (!workspaceFolder) {
                throw new Error('Workspace folder not found');
            }

            const tempCoveragePath = path.join(
                workspaceFolder.uri.fsPath,
                'temp-coverage',
                'coverage-summary.json'
            );

            // Try to read the generated coverage file
            let coverageData: any = null;
            try {
                if (fs.existsSync(tempCoveragePath)) {
                    const coverageContent = fs.readFileSync(tempCoveragePath, 'utf8');
                    coverageData = JSON.parse(coverageContent);
                }
            } catch (error) {
                this.loggingService.failure('Could not read temporary coverage file', error);
            }

            // Parse test results from output
            const testResults = this.parseTestResults(stdout, stderr, framework);

            // Extract coverage for the specific file
            let fileCoverage: FileCoverage | null = null;
            if (coverageData) {
                const normalizedPath = path.normalize(filePath).replace(/\\/g, '/');

                // Look for the file in coverage data
                for (const [covPath, covData] of Object.entries(coverageData)) {
                    if (covPath === 'total') continue;

                    const normalizedCovPath = path.normalize(covPath as string).replace(/\\/g, '/');
                    if (
                        normalizedCovPath.endsWith(normalizedPath) ||
                        normalizedPath.endsWith(normalizedCovPath)
                    ) {
                        fileCoverage = this.convertToCoverageFormat(covData as any, filePath);
                        break;
                    }
                }
            }

            // Clean up temporary coverage files
            this.cleanupTempCoverage(workspaceFolder.uri.fsPath);

            return {
                coverage: fileCoverage,
                success: testResults.testsPassed,
                testsPassed: testResults.testsPassed,
                testResults: testResults.details,
                error: testResults.testsPassed ? undefined : 'Some tests failed',
            };
        } catch (error) {
            return {
                coverage: null,
                success: false,
                testsPassed: false,
                error: error instanceof Error ? error.message : String(error),
            };
        }
    }

    /**
     * Parse test results from command output
     */
    private parseTestResults(
        stdout: string,
        stderr: string,
        framework: any
    ): { testsPassed: boolean; details?: any } {
        const output = stdout + stderr;

        // Jest patterns
        if (framework.testFramework === TestFramework.Jest) {
            const _passedMatch = output.match(/(\d+) passed/);
            const _failedMatch = output.match(/(\d+) failed/);
            const totalMatch = output.match(/Tests:\s+(\d+) failed,\s+(\d+) passed,\s+(\d+) total/);

            if (totalMatch) {
                const failed = parseInt(totalMatch[1], 10);
                const passed = parseInt(totalMatch[2], 10);
                return {
                    testsPassed: failed === 0,
                    details: { passed, failed, total: passed + failed },
                };
            }
        }

        // Vitest patterns
        if (framework.testFramework === TestFramework.Vitest) {
            const testMatch = output.match(/Test Files\s+(\d+) passed/);
            const failMatch = output.match(/(\d+) failed/);

            if (testMatch) {
                return {
                    testsPassed: !failMatch,
                    details: {
                        passed: parseInt(testMatch[1], 10),
                        failed: failMatch ? parseInt(failMatch[1], 10) : 0,
                    },
                };
            }
        }

        // Default: assume passed if no error indicators
        const hasErrors =
            output.toLowerCase().includes('error') ||
            output.toLowerCase().includes('failed') ||
            output.toLowerCase().includes('failing');

        return { testsPassed: !hasErrors };
    }

    /**
     * Convert coverage data to FileCoverage format
     */
    private convertToCoverageFormat(data: any, filePath: string): FileCoverage {
        return {
            filePath: filePath,
            lines: {
                total: data.lines?.total || 0,
                covered: data.lines?.covered || 0,
                percentage: data.lines?.pct || 0,
                details: [], // coverage-summary.json does not expose line-by-line data
            },
            functions: {
                total: data.functions?.total || 0,
                covered: data.functions?.covered || 0,
                percentage: data.functions?.pct || 0,
            },
            branches: {
                total: data.branches?.total || 0,
                covered: data.branches?.covered || 0,
                percentage: data.branches?.pct || 0,
            },
            statements: {
                total: data.statements?.total || 0,
                covered: data.statements?.covered || 0,
                percentage: data.statements?.pct || 0,
            },
        };
    }

    /**
     * Clean up temporary coverage files
     */
    private cleanupTempCoverage(workspacePath: string): void {
        try {
            const tempDir = path.join(workspacePath, 'temp-coverage');
            if (fs.existsSync(tempDir)) {
                fs.rmSync(tempDir, { recursive: true, force: true });
            }
        } catch (error) {
            this.loggingService.debug('Could not clean up temporary coverage files', error);
        }
    }

    /**
     * Cancel any pending executions for a file
     */
    public cancelExecution(filePath: string): void {
        const normalizedPath = path.normalize(filePath);

        const timer = this.debounceTimers.get(normalizedPath);
        if (timer) {
            clearTimeout(timer);
            this.debounceTimers.delete(normalizedPath);
        }
    }

    public dispose(): void {
        // Clear all debounce timers
        for (const timer of this.debounceTimers.values()) {
            clearTimeout(timer);
        }
        this.debounceTimers.clear();
        this.runningExecutions.clear();
    }
}
