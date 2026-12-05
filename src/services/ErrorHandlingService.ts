import * as vscode from 'vscode';
import type { LoggingService } from './LoggingService';
import type { TelemetryService } from './TelemetryService';

export interface ErrorContext {
    operation: string;
    filePath?: string;
    framework?: string;
    additionalInfo?: Record<string, any>;
}

export interface ParseError extends Error {
    filePath: string;
    parseType: 'lcov' | 'istanbul' | 'v8' | 'unknown';
    lineNumber?: number;
}

/**
 * Centralized error handling service with graceful degradation
 * Handles all parsing, file system, and runtime errors
 */
export class ErrorHandlingService {
    private static instance: ErrorHandlingService;
    private readonly logger: LoggingService;
    private telemetryService?: TelemetryService;

    private constructor(logger: LoggingService) {
        this.logger = logger;
    }

    public static getInstance(logger?: LoggingService): ErrorHandlingService {
        if (!ErrorHandlingService.instance) {
            if (!logger) {
                throw new Error('ErrorHandlingService requires logger for initialization');
            }
            ErrorHandlingService.instance = new ErrorHandlingService(logger);
        }
        return ErrorHandlingService.instance;
    }

    public setTelemetryService(telemetryService: TelemetryService): void {
        this.telemetryService = telemetryService;
    }

    /**
     * Handle parsing errors gracefully
     */
    public async handleParseError(error: Error, context: ErrorContext): Promise<void> {
        const parseError: ParseError = {
            ...error,
            filePath: context.filePath || 'unknown',
            parseType: this.inferParseType(context.filePath, error.message),
        };

        this.logger.error(`Parse error in ${context.operation}`, {
            filePath: parseError.filePath,
            parseType: parseError.parseType,
            message: parseError.message,
            context: context.additionalInfo,
        });

        // Record telemetry (anonymous)
        if (this.telemetryService) {
            await this.telemetryService.recordParseError(parseError.parseType);
        }

        // Show user-friendly error message
        this.showParseErrorNotification(parseError, context);
    }

    /**
     * Handle file system errors gracefully
     */
    public async handleFileSystemError(error: Error, context: ErrorContext): Promise<void> {
        this.logger.error(`File system error in ${context.operation}`, {
            filePath: context.filePath,
            message: error.message,
            context: context.additionalInfo,
        });

        // Determine if this is a recoverable error
        const isRecoverable = this.isRecoverableFileError(error);

        if (isRecoverable) {
            this.logger.info(`Attempting recovery for file system error: ${error.message}`);
            // Could implement retry logic here
        } else {
            this.showFileSystemErrorNotification(error, context);
        }
    }

    /**
     * Handle configuration errors gracefully
     */
    public async handleConfigurationError(error: Error, context: ErrorContext): Promise<void> {
        this.logger.error(`Configuration error in ${context.operation}`, {
            message: error.message,
            context: context.additionalInfo,
        });

        vscode.window
            .showWarningMessage(
                `File Coverage configuration issue: ${error.message}`,
                'Open Settings',
                'Show Details'
            )
            .then(selection => {
                if (selection === 'Open Settings') {
                    vscode.commands.executeCommand('workbench.action.openSettings', 'fileCoverage');
                } else if (selection === 'Show Details') {
                    this.logger.show();
                }
            });
    }

    /**
     * Handle command execution errors gracefully
     */
    public async handleCommandError(error: Error, context: ErrorContext): Promise<void> {
        this.logger.error(`Command execution error in ${context.operation}`, {
            message: error.message,
            context: context.additionalInfo,
        });

        vscode.window
            .showErrorMessage(
                `Failed to execute command: ${error.message}`,
                'Show Details',
                'Report Issue'
            )
            .then(selection => {
                if (selection === 'Show Details') {
                    this.logger.show();
                } else if (selection === 'Report Issue') {
                    this.openIssueReporter(error, context);
                }
            });
    }

    /**
     * Handle unexpected errors with fallback
     */
    public async handleUnexpectedError(error: Error, context: ErrorContext): Promise<void> {
        this.logger.error(`Unexpected error in ${context.operation}`, {
            message: error.message,
            stack: error.stack,
            context: context.additionalInfo,
        });

        vscode.window
            .showErrorMessage(
                `File Coverage encountered an unexpected error. The extension will continue to work, but some features may be limited.`,
                'Show Details',
                'Report Issue'
            )
            .then(selection => {
                if (selection === 'Show Details') {
                    this.logger.show();
                } else if (selection === 'Report Issue') {
                    this.openIssueReporter(error, context);
                }
            });
    }

    /**
     * Wrap async operations with error handling
     */
    public async safeExecute<T>(
        operation: () => Promise<T>,
        context: ErrorContext,
        fallback?: T
    ): Promise<T | undefined> {
        try {
            return await operation();
        } catch (error) {
            if (error instanceof Error) {
                if (context.operation.includes('parse')) {
                    await this.handleParseError(error, context);
                } else if (
                    context.operation.includes('file') ||
                    context.operation.includes('read')
                ) {
                    await this.handleFileSystemError(error, context);
                } else if (context.operation.includes('config')) {
                    await this.handleConfigurationError(error, context);
                } else if (context.operation.includes('command')) {
                    await this.handleCommandError(error, context);
                } else {
                    await this.handleUnexpectedError(error, context);
                }
            }

            return fallback;
        }
    }

    /**
     * Wrap sync operations with error handling
     */
    public safeExecuteSync<T>(
        operation: () => T,
        context: ErrorContext,
        fallback?: T
    ): T | undefined {
        try {
            return operation();
        } catch (error) {
            if (error instanceof Error) {
                // Log synchronously, handle async later
                this.logger.error(`Sync error in ${context.operation}`, {
                    message: error.message,
                    context: context.additionalInfo,
                });

                // Handle async error handling in next tick
                setImmediate(() => {
                    this.handleUnexpectedError(error as Error, context);
                });
            }

            return fallback;
        }
    }

    private inferParseType(filePath?: string, errorMessage?: string): ParseError['parseType'] {
        if (!filePath && !errorMessage) return 'unknown';

        const path = filePath?.toLowerCase() || '';
        const message = errorMessage?.toLowerCase() || '';

        if (path.includes('lcov') || message.includes('lcov')) return 'lcov';
        if (path.includes('istanbul') || message.includes('istanbul')) return 'istanbul';
        if (path.includes('v8') || message.includes('v8')) return 'v8';

        return 'unknown';
    }

    private isRecoverableFileError(error: Error): boolean {
        // A missing report is user-actionable (generate coverage / fix the path), so it
        // is reported. These codes are transient and stay silent for the user.
        const recoverableErrors = [
            'EACCES', // Permission denied - might be temporary
            'EMFILE', // Too many open files - might resolve
            'EAGAIN', // Resource temporarily unavailable
        ];

        return recoverableErrors.some(code => error.message.includes(code));
    }

    private showParseErrorNotification(error: ParseError, _context: ErrorContext): void {
        const message = `Failed to parse ${error.parseType} coverage file: ${error.filePath}`;

        vscode.window
            .showWarningMessage(message, 'Show Details', 'Check File Format')
            .then(selection => {
                if (selection === 'Show Details') {
                    this.logger.show();
                } else if (selection === 'Check File Format') {
                    vscode.env.openExternal(
                        vscode.Uri.parse(
                            'https://github.com/your-username/vscode-file-coverage#supported-formats'
                        )
                    );
                }
            });
    }

    private showFileSystemErrorNotification(error: Error, _context: ErrorContext): void {
        const message = `File system error: ${error.message}`;

        vscode.window.showWarningMessage(message, 'Show Details', 'Retry').then(selection => {
            if (selection === 'Show Details') {
                this.logger.show();
            } else if (selection === 'Retry') {
                // Could trigger a refresh here
                vscode.commands.executeCommand('fileCoverage.refreshCoverage');
            }
        });
    }

    private openIssueReporter(error: Error, context: ErrorContext): void {
        const issueBody = encodeURIComponent(
            `
**Error Description:**
${error.message}

**Operation:** ${context.operation}
**File Path:** ${context.filePath || 'N/A'}
**Framework:** ${context.framework || 'N/A'}

**Stack Trace:**
\`\`\`
${error.stack || 'No stack trace available'}
\`\`\`

**Additional Context:**
${JSON.stringify(context.additionalInfo, null, 2)}

**VS Code Version:** ${vscode.version}
**Extension Version:** 1.0.0
        `.trim()
        );

        const issueUrl = `https://github.com/your-username/vscode-file-coverage/issues/new?body=${issueBody}`;
        vscode.env.openExternal(vscode.Uri.parse(issueUrl));
    }
}
