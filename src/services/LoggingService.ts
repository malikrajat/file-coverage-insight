import * as vscode from 'vscode';

export type LogLevel = 'error' | 'warn' | 'info' | 'debug';

export type ErrorLogLevel = 'error' | 'failure';

/**
 * A single error or failure event captured by the extension.
 * Info/debug output is intentionally not stored here.
 */
export interface ErrorLogEntry {
    timestamp: string;
    level: ErrorLogLevel;
    message: string;
    details?: string;
}

const ERROR_LOG_STORAGE_KEY = 'fileCoverage.errorLogs';
const MAX_ERROR_LOG_ENTRIES = 200;

/**
 * Centralized logging service that outputs to VS Code output channel
 * Respects user's log level preference and provides structured logging.
 *
 * Error and failure events are also kept in a small persistent list so they can
 * be reviewed, exported, or emailed without digging through the full output channel.
 */
export class LoggingService {
    private static instance: LoggingService;
    private readonly outputChannel: vscode.OutputChannel;
    private logLevel: LogLevel = 'info';
    private errorLogs: ErrorLogEntry[] = [];
    private storage?: vscode.Memento;
    private readonly errorLogListeners = new Set<(entry: ErrorLogEntry) => void>();

    private constructor() {
        this.outputChannel = vscode.window.createOutputChannel('File Coverage');
        this.updateLogLevel();

        // Listen for configuration changes
        vscode.workspace.onDidChangeConfiguration(e => {
            if (e.affectsConfiguration('fileCoverage.logLevel')) {
                this.updateLogLevel();
            }
        });
    }

    public static getInstance(): LoggingService {
        if (!LoggingService.instance) {
            LoggingService.instance = new LoggingService();
        }
        return LoggingService.instance;
    }

    /**
     * Load previously captured error logs from extension storage.
     * Called during activation; the service still works in-memory without it.
     */
    public initialize(context: vscode.ExtensionContext): void {
        try {
            this.storage = context.globalState;
            const stored = context.globalState.get<ErrorLogEntry[]>(ERROR_LOG_STORAGE_KEY, []);
            this.errorLogs = Array.isArray(stored) ? stored.slice(-MAX_ERROR_LOG_ENTRIES) : [];
        } catch (error) {
            console.error('[File Coverage] Failed to load stored error logs', error);
        }
    }

    private updateLogLevel(): void {
        const config = vscode.workspace.getConfiguration('fileCoverage');
        this.logLevel = config.get<LogLevel>('logLevel', 'info');
    }

    private shouldLog(level: LogLevel): boolean {
        const levels: Record<LogLevel, number> = {
            error: 0,
            warn: 1,
            info: 2,
            debug: 3,
        };

        return levels[level] <= levels[this.logLevel];
    }

    private safeStringify(value: any, indent = 2): string {
        const seen = new WeakSet<object>();

        try {
            return JSON.stringify(
                value,
                (_key, nestedValue) => {
                    if (typeof nestedValue === 'object' && nestedValue !== null) {
                        if (seen.has(nestedValue)) {
                            return '[Circular]';
                        }
                        seen.add(nestedValue);
                    }
                    return nestedValue;
                },
                indent
            );
        } catch (_error) {
            return '[Object - could not serialize]';
        }
    }

    private formatData(data?: any): string | undefined {
        if (data === undefined) {
            return undefined;
        }

        if (data instanceof Error) {
            let formatted = data.message;
            if (data.stack) {
                formatted += `\n${data.stack}`;
            }
            return formatted;
        }

        if (typeof data === 'object') {
            return this.safeStringify(data);
        }

        return String(data);
    }

    private formatMessage(level: LogLevel, message: string, data?: any): string {
        const timestamp = new Date().toISOString();
        const levelStr = level.toUpperCase().padEnd(5);

        let formatted = `[${timestamp}] ${levelStr} ${message}`;
        const details = this.formatData(data);

        if (details !== undefined) {
            formatted += `\n  Data: ${details}`;
        }

        return formatted;
    }

    private log(level: LogLevel, message: string, data?: any, errorLogLevel?: ErrorLogLevel): void {
        if (!this.shouldLog(level)) {
            return;
        }

        const formatted = this.formatMessage(level, message, data);
        this.outputChannel.appendLine(formatted);

        // For errors and warnings, also show in console for development
        if (level === 'error' || level === 'warn') {
            console[level](`[File Coverage] ${message}`, data);
        }

        if (errorLogLevel) {
            this.recordErrorLog(errorLogLevel, message, data);
        }
    }

    private recordErrorLog(level: ErrorLogLevel, message: string, data?: any): void {
        const entry: ErrorLogEntry = {
            timestamp: new Date().toISOString(),
            level,
            message,
            details: this.formatData(data),
        };

        this.errorLogs.push(entry);
        if (this.errorLogs.length > MAX_ERROR_LOG_ENTRIES) {
            this.errorLogs.splice(0, this.errorLogs.length - MAX_ERROR_LOG_ENTRIES);
        }

        this.persistErrorLogs();

        for (const listener of this.errorLogListeners) {
            try {
                listener(entry);
            } catch (listenerError) {
                console.error('[File Coverage] Error log listener failed', listenerError);
            }
        }
    }

    private persistErrorLogs(): void {
        if (!this.storage) {
            return;
        }

        try {
            void Promise.resolve(this.storage.update(ERROR_LOG_STORAGE_KEY, this.errorLogs)).catch(
                () => {
                    console.error('[File Coverage] Failed to persist error logs');
                }
            );
        } catch (error) {
            console.error('[File Coverage] Failed to persist error logs', error);
        }
    }

    public error(message: string, data?: any): void {
        this.log('error', message, data, 'error');
    }

    /**
     * Log a failure case (for example a coverage run or test run that did not succeed).
     * Failures are recorded alongside errors so they show up in the error log panel.
     */
    public failure(message: string, data?: any): void {
        this.log('error', message, data, 'failure');
    }

    public warn(message: string, data?: any): void {
        this.log('warn', message, data);
    }

    public info(message: string, data?: any): void {
        this.log('info', message, data);
    }

    public debug(message: string, data?: any): void {
        this.log('debug', message, data);
    }

    /**
     * All captured error and failure entries, oldest first.
     */
    public getErrorLogs(): ErrorLogEntry[] {
        return [...this.errorLogs];
    }

    /**
     * Subscribe to newly captured error/failure entries.
     */
    public onErrorLogged(listener: (entry: ErrorLogEntry) => void): { dispose(): void } {
        this.errorLogListeners.add(listener);
        return {
            dispose: () => {
                this.errorLogListeners.delete(listener);
            },
        };
    }

    /**
     * Clear only the captured error/failure entries.
     */
    public async clearErrorLogs(): Promise<void> {
        this.errorLogs = [];

        if (!this.storage) {
            return;
        }

        try {
            await this.storage.update(ERROR_LOG_STORAGE_KEY, []);
        } catch (error) {
            console.error('[File Coverage] Failed to clear stored error logs', error);
        }
    }

    /**
     * Show the output channel to user
     */
    public show(): void {
        this.outputChannel.show();
    }

    /**
     * Clear the output channel
     */
    public clear(): void {
        this.outputChannel.clear();
    }

    /**
     * Log an error with context and show notification to user
     */
    public errorWithNotification(message: string, error?: any, showDetails: boolean = true): void {
        this.error(message, error);

        const actions: string[] = showDetails ? ['Show Details'] : [];

        vscode.window.showErrorMessage(`File Coverage: ${message}`, ...actions).then(selection => {
            if (selection === 'Show Details') {
                this.show();
            }
        });
    }

    /**
     * Log a warning with optional user notification
     */
    public warnWithNotification(message: string, data?: any, notify: boolean = false): void {
        this.warn(message, data);

        if (notify) {
            vscode.window.showWarningMessage(`File Coverage: ${message}`);
        }
    }

    /**
     * Dispose of resources
     */
    public dispose(): void {
        this.errorLogListeners.clear();
        this.outputChannel.dispose();
    }
}
