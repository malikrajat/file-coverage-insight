import * as vscode from 'vscode';
import { CoverageManager } from './core/CoverageManager';
import { ErrorHandlingService } from './services/ErrorHandlingService';
import { ErrorLogService } from './services/ErrorLogService';
import { LoggingService } from './services/LoggingService';
import { TelemetryService } from './services/TelemetryService';
import { WorkspaceTrustService } from './services/WorkspaceTrustService';

let coverageManager: CoverageManager;
let loggingService: LoggingService;
let telemetryService: TelemetryService;
let workspaceTrustService: WorkspaceTrustService;
let errorHandlingService: ErrorHandlingService;
let errorLogService: ErrorLogService;

export async function activate(context: vscode.ExtensionContext): Promise<void> {
    try {
        console.log('File Coverage Insight extension starting...');

        // Initialize core services first (using working pattern)
        loggingService = LoggingService.getInstance();
        loggingService.initialize(context);
        loggingService.info('Activating File Coverage Insight extension');

        errorHandlingService = ErrorHandlingService.getInstance(loggingService);
        workspaceTrustService = WorkspaceTrustService.getInstance(loggingService);
        telemetryService = TelemetryService.getInstance(context, loggingService);
        errorLogService = new ErrorLogService(context, loggingService);

        // Connect services
        errorHandlingService.setTelemetryService(telemetryService);

        // Record activation in telemetry
        await telemetryService.recordActivation();

        // Check workspace trust
        const trustStatus = workspaceTrustService.getTrustStatus();
        loggingService.info(`Workspace trust status: ${trustStatus.message}`);

        // Initialize the coverage manager using the working pattern
        coverageManager = new CoverageManager(context, {
            loggingService,
            telemetryService,
            workspaceTrustService,
            errorHandlingService,
        });

        // Register commands with error handling
        const refreshCommand = vscode.commands.registerCommand(
            'fileCoverage.refreshCoverage',
            async () => {
                await errorHandlingService.safeExecute(
                    async () => {
                        await coverageManager.refreshCoverage();
                        vscode.window.showInformationMessage('Coverage data refreshed');
                    },
                    { operation: 'refresh coverage command' }
                );
            }
        );

        const toggleCommand = vscode.commands.registerCommand('fileCoverage.toggleCoverage', () => {
            errorHandlingService.safeExecuteSync(
                () => {
                    coverageManager.toggleCoverage();
                },
                { operation: 'toggle coverage command' }
            );
        });

        const runTestsCommand = vscode.commands.registerCommand(
            'fileCoverage.runTests',
            async () => {
                // Check workspace trust before running tests
                const canExecute = await workspaceTrustService.validateTrustForCommand('run tests');
                if (!canExecute) {
                    return;
                }

                await errorHandlingService.safeExecute(
                    async () => {
                        await coverageManager.runTestsWithCoverage();
                    },
                    { operation: 'run tests command' }
                );
            }
        );

        const showQuickActionsCommand = vscode.commands.registerCommand(
            'fileCoverage.showQuickActions',
            async () => {
                await errorHandlingService.safeExecute(
                    async () => {
                        await coverageManager.showQuickActions();
                    },
                    { operation: 'show quick actions command' }
                );
            }
        );

        const showFrameworkInfoCommand = vscode.commands.registerCommand(
            'fileCoverage.showFrameworkInfo',
            async () => {
                await errorHandlingService.safeExecute(
                    async () => {
                        await coverageManager.showFrameworkInfo();
                    },
                    { operation: 'show framework info command' }
                );
            }
        );

        // Add telemetry command
        const showTelemetryCommand = vscode.commands.registerCommand(
            'fileCoverage.showTelemetryInfo',
            async () => {
                await telemetryService.showTelemetryInfo();
            }
        );

        // Opened by clicking the "No Coverage" status bar item
        const showNoCoverageHelpCommand = vscode.commands.registerCommand(
            'fileCoverage.showNoCoverageHelp',
            async () => {
                await errorHandlingService.safeExecute(
                    async () => {
                        await coverageManager.showNoCoverageHelp();
                    },
                    { operation: 'show no coverage help' }
                );
            }
        );

        // Error log actions: email, show panel, export and clear
        const emailErrorLogsCommand = vscode.commands.registerCommand(
            'fileCoverage.emailErrorLogs',
            async () => {
                await errorHandlingService.safeExecute(() => errorLogService.emailErrorLogs(), {
                    operation: 'email error logs command',
                });
            }
        );

        const showErrorLogsCommand = vscode.commands.registerCommand(
            'fileCoverage.showErrorLogs',
            async () => {
                await errorHandlingService.safeExecute(() => errorLogService.showErrorLogs(), {
                    operation: 'show error logs command',
                });
            }
        );

        const exportErrorLogsCommand = vscode.commands.registerCommand(
            'fileCoverage.exportErrorLogs',
            async () => {
                await errorHandlingService.safeExecute(() => errorLogService.exportErrorLogs(), {
                    operation: 'export error logs command',
                });
            }
        );

        const clearErrorLogsCommand = vscode.commands.registerCommand(
            'fileCoverage.clearErrorLogs',
            async () => {
                await errorHandlingService.safeExecute(() => errorLogService.clearErrorLogs(), {
                    operation: 'clear error logs command',
                });
            }
        );

        // Listen for workspace trust changes
        const trustChangeListener = workspaceTrustService.onTrustChanged(trusted => {
            loggingService.info(`Workspace trust changed: ${trusted ? 'trusted' : 'not trusted'}`);
            if (trusted) {
                // Refresh coverage when workspace becomes trusted
                coverageManager.refreshCoverage();
            }
        });

        // Add disposables to context
        context.subscriptions.push(
            refreshCommand,
            toggleCommand,
            runTestsCommand,
            showQuickActionsCommand,
            showFrameworkInfoCommand,
            showTelemetryCommand,
            showNoCoverageHelpCommand,
            emailErrorLogsCommand,
            showErrorLogsCommand,
            exportErrorLogsCommand,
            clearErrorLogsCommand,
            trustChangeListener,
            errorLogService,
            loggingService,
            coverageManager
        );

        // Initialize coverage for currently active editor
        if (vscode.window.activeTextEditor) {
            await coverageManager.refreshCoverage();
        }

        loggingService.info('File Coverage Insight extension activated successfully');
        console.log('File Coverage Insight extension activated successfully');
    } catch (error) {
        console.error('File Coverage Insight extension activation failed:', error);
        loggingService?.error('Extension activation failed', error);
        vscode.window.showErrorMessage(
            `File Coverage Insight extension failed to activate: ${error}`
        );
        throw error;
    }
}

export function deactivate(): void {
    if (loggingService) {
        loggingService.info('Deactivating File Coverage Insight extension');
    }

    // Dispose of services in reverse order
    if (coverageManager) {
        coverageManager.dispose();
    }
    if (errorLogService) {
        errorLogService.dispose();
    }
    if (loggingService) {
        loggingService.dispose();
    }
}
