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

export interface RealTimeCoverageResult {
    coverage: FileCoverage | null;
    success: boolean;
    error?: string;
    testsPassed: boolean;
    executionTime: number;
}

export class RealTimeCoverageExecutor implements vscode.Disposable {
    private debounceTimers = new Map<string, NodeJS.Timeout>();
    private runningExecutions = new Map<string, Promise<RealTimeCoverageResult>>();
    private pendingRequests = new Map<string, Array<(result: RealTimeCoverageResult) => void>>();
    private readonly DEBOUNCE_MS = 2000; // 2 second debounce
    private readonly EXECUTION_TIMEOUT = 30000; // 30 second timeout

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
    ): Promise<RealTimeCoverageResult> {
        const normalizedPath = path.normalize(filePath);

        // Return existing execution if already running
        const existingExecution = this.runningExecutions.get(normalizedPath);
        if (existingExecution) {
            this.loggingService.debug(
                `Coverage execution already running for ${path.basename(filePath)}`
            );
            return existingExecution;
        }

        return new Promise(resolve => {
            // Every caller that arrives inside the debounce window is registered here so
            // that they are all resolved by the single run that eventually executes.
            const waiters = this.pendingRequests.get(normalizedPath) ?? [];
            waiters.push(resolve);
            this.pendingRequests.set(normalizedPath, waiters);

            // Restart the debounce window on each new request
            const existingTimer = this.debounceTimers.get(normalizedPath);
            if (existingTimer) {
                clearTimeout(existingTimer);
            }

            const timer = setTimeout(async () => {
                this.debounceTimers.delete(normalizedPath);

                const pending = this.pendingRequests.get(normalizedPath) ?? [];
                this.pendingRequests.delete(normalizedPath);

                this.loggingService.info(
                    `Executing coverage for ${path.basename(filePath)} (trigger: ${trigger})`
                );

                const execution = this.performCoverageExecution(filePath);
                this.runningExecutions.set(normalizedPath, execution);

                try {
                    const result = await execution;
                    for (const resolvePending of pending) {
                        resolvePending(result);
                    }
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
    private async performCoverageExecution(filePath: string): Promise<RealTimeCoverageResult> {
        const startTime = Date.now();

        try {
            const workspaceFolder = vscode.workspace.getWorkspaceFolder(vscode.Uri.file(filePath));
            if (!workspaceFolder) {
                throw new Error('File is not in a workspace folder');
            }

            // Additional validation
            const fileName = path.basename(filePath);

            // Skip inappropriate files
            if (fileName.endsWith('.d.ts')) {
                throw new Error('Cannot run coverage on TypeScript declaration files');
            }

            if (filePath.includes('node_modules')) {
                throw new Error('Cannot run coverage on node_modules files');
            }

            // Get custom command from configuration first
            const customCommand = this.configService.getRunTestsCommand();
            let command: string | null = null;

            if (customCommand) {
                const relativePath = path.relative(workspaceFolder.uri.fsPath, filePath);
                command = customCommand.replace(/\$\{file\}/g, relativePath);
                this.loggingService.info(`Using custom command: ${command}`);
            } else {
                // Detect framework and build appropriate command
                const framework = await this.frameworkDetection.detectFramework(workspaceFolder);
                command = this.buildCoverageCommand(
                    filePath,
                    workspaceFolder.uri.fsPath,
                    framework
                );

                if (!command) {
                    const frameworkName = framework.testFramework || 'Unknown';
                    throw new Error(
                        `No suitable coverage command available for ${fileName} (detected: ${frameworkName}). Please configure a custom test command in settings: "fileCoverage.runTestsCommand": "your-test-command \${file}"`
                    );
                }

                this.loggingService.info(
                    `Using auto-detected command for ${framework.testFramework}: ${command}`
                );
            }

            // Execute the coverage command
            this.loggingService.debug(`Executing: ${command}`);
            const { stdout, stderr } = await execAsync(command, {
                cwd: workspaceFolder.uri.fsPath,
                timeout: this.EXECUTION_TIMEOUT,
                env: { ...process.env, NODE_ENV: 'test' },
            });

            // Parse the results
            const result = await this.parseCoverageOutput(
                filePath,
                stdout,
                stderr,
                workspaceFolder.uri.fsPath
            );

            const executionTime = Date.now() - startTime;
            result.executionTime = executionTime;

            if (result.success) {
                this.loggingService.info(
                    `Coverage completed for ${fileName}: ${result.coverage?.lines.percentage || 0}% (${executionTime}ms)`
                );
            } else {
                this.loggingService.failure(
                    `Coverage failed for ${fileName}: ${result.error} (${executionTime}ms)`
                );
            }

            return result;
        } catch (error) {
            const executionTime = Date.now() - startTime;
            const errorMessage = error instanceof Error ? error.message : String(error);
            const fileName = path.basename(filePath);

            // Log different levels based on error type
            if (
                errorMessage.includes('Cannot run coverage on') ||
                errorMessage.includes('No suitable test framework')
            ) {
                this.loggingService.debug(`Skipping coverage for ${fileName}: ${errorMessage}`);
            } else {
                this.loggingService.error(`Coverage execution failed for ${fileName}`, error);
            }

            return {
                coverage: null,
                success: false,
                error: errorMessage,
                testsPassed: false,
                executionTime,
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

        this.loggingService.debug(
            `Building coverage command for ${relativePath}, detected framework: ${framework.testFramework}`
        );

        // Build framework-specific commands
        switch (framework.testFramework) {
            case TestFramework.Jest:
                if (testFilePath) {
                    return `npx jest "${testFilePath}" --coverage --coverageReporters=json-summary --coverageDirectory=.coverage-temp --collectCoverageFrom="${relativePath}" --silent --passWithNoTests`;
                }
                return `npx jest --findRelatedTests "${relativePath}" --coverage --coverageReporters=json-summary --coverageDirectory=.coverage-temp --silent --passWithNoTests`;

            case TestFramework.Vitest:
                return `npx vitest run --coverage --coverage.reporter=json-summary --coverage.reportsDirectory=.coverage-temp "${relativePath}" --reporter=silent --run`;

            case TestFramework.Karma:
                // Karma is typically for Angular projects - but it's complex to run for individual files
                if (this.isAngularProject(workspacePath)) {
                    this.loggingService.warn(
                        `Angular/Karma projects require full test suite execution. Consider using a custom command for file-specific testing.`
                    );
                    return null; // Skip individual file testing for Angular - too complex
                }
                return null; // Skip Karma for non-Angular projects

            default:
                // Check if package.json has test script
                if (this.hasTestScript(workspacePath)) {
                    return `npm test -- --coverage --coverageReporters=json-summary --coverageDirectory=.coverage-temp --passWithNoTests`;
                }

                this.loggingService.warn(`No suitable test framework detected for ${relativePath}`);
                return null;
        }
    }

    /**
     * Check if this is an Angular project
     */
    private isAngularProject(workspacePath: string): boolean {
        try {
            const angularJsonPath = path.join(workspacePath, 'angular.json');
            return fs.existsSync(angularJsonPath);
        } catch {
            return false;
        }
    }

    /**
     * Check if package.json has a test script
     */
    private hasTestScript(workspacePath: string): boolean {
        try {
            const packageJsonPath = path.join(workspacePath, 'package.json');
            if (fs.existsSync(packageJsonPath)) {
                const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
                return packageJson.scripts?.test;
            }
        } catch {
            // Ignore errors
        }
        return false;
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
        workspacePath: string
    ): Promise<RealTimeCoverageResult> {
        try {
            // Look for temporary coverage files
            const tempCoveragePath = path.join(
                workspacePath,
                '.coverage-temp',
                'coverage-summary.json'
            );

            // Try to read the generated coverage file
            let coverageData: any = null;
            try {
                if (fs.existsSync(tempCoveragePath)) {
                    const coverageContent = fs.readFileSync(tempCoveragePath, 'utf8');
                    coverageData = JSON.parse(coverageContent);
                    this.loggingService.debug('Successfully read temporary coverage file');
                }
            } catch (error) {
                this.loggingService.failure('Could not read temporary coverage file', error);
            }

            // Parse test results from output
            const testResults = this.parseTestResults(stdout, stderr);

            // Extract coverage for the specific file
            let fileCoverage: FileCoverage | null = null;
            if (coverageData) {
                const normalizedPath = path.normalize(filePath).replace(/\\/g, '/');

                // Look for the file in coverage data
                for (const [covPath, covData] of Object.entries(coverageData)) {
                    if (covPath === 'total') continue;

                    const normalizedCovPath = path.normalize(covPath as string).replace(/\\/g, '/');
                    if (
                        normalizedCovPath.includes(normalizedPath) ||
                        normalizedPath.includes(normalizedCovPath)
                    ) {
                        fileCoverage = this.convertToCoverageFormat(covData as any, filePath);
                        break;
                    }
                }
            }

            // Clean up temporary coverage files
            this.cleanupTempCoverage(workspacePath);

            return {
                coverage: fileCoverage,
                success: testResults.testsPassed && fileCoverage !== null,
                testsPassed: testResults.testsPassed,
                error: testResults.testsPassed ? undefined : 'Some tests failed',
                executionTime: 0, // Will be set by caller
            };
        } catch (error) {
            return {
                coverage: null,
                success: false,
                testsPassed: false,
                error: error instanceof Error ? error.message : String(error),
                executionTime: 0,
            };
        }
    }

    /**
     * Parse test results from command output
     */
    private parseTestResults(stdout: string, stderr: string): { testsPassed: boolean } {
        const output = `${stdout}\n${stderr}`;

        // Explicit counters win, because a *successful* run reports "0 failed". Matching
        // the bare word "failed" would report passing suites as failures.
        const reportedFailures = [...output.matchAll(/(\d+)\s+failed\b/gi)].map(match =>
            Number.parseInt(match[1], 10)
        );
        if (reportedFailures.length > 0) {
            return { testsPassed: reportedFailures.every(count => count === 0) };
        }

        const failureIndicators = [/\bFAIL\b/, /\bfailing\b/i, /\berror\b/i, /✕/, /❌/];
        if (failureIndicators.some(pattern => pattern.test(output))) {
            return { testsPassed: false };
        }

        const successIndicators = [/\bPASS\b/, /\bpassed\b/i, /✓/, /✅/];
        if (successIndicators.some(pattern => pattern.test(output))) {
            return { testsPassed: true };
        }

        // No usable signal: only an empty log is treated as a clean run.
        return { testsPassed: output.trim().length === 0 };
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
            const tempDir = path.join(workspacePath, '.coverage-temp');
            if (fs.existsSync(tempDir)) {
                fs.rmSync(tempDir, { recursive: true, force: true });
                this.loggingService.debug('Cleaned up temporary coverage files');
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
            this.loggingService.debug(
                `Cancelled pending coverage execution for ${path.basename(filePath)}`
            );
        }

        const waiters = this.pendingRequests.get(normalizedPath);
        if (waiters && waiters.length > 0) {
            this.pendingRequests.delete(normalizedPath);
            const cancelled: RealTimeCoverageResult = {
                coverage: null,
                success: false,
                error: 'Coverage execution cancelled',
                testsPassed: false,
                executionTime: 0,
            };
            for (const resolvePending of waiters) {
                resolvePending(cancelled);
            }
        }
    }

    public dispose(): void {
        // Clear all debounce timers
        for (const timer of this.debounceTimers.values()) {
            clearTimeout(timer);
        }
        this.debounceTimers.clear();

        // Release any caller that is still waiting on a debounced run
        for (const [filePath] of this.pendingRequests) {
            this.cancelExecution(filePath);
        }

        this.pendingRequests.clear();
        this.runningExecutions.clear();
        this.loggingService.info('RealTimeCoverageExecutor disposed');
    }
}
