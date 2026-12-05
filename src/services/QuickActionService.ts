import * as vscode from 'vscode';
import type { FileCoverage } from '../types/Coverage';
import type { ConfigurationService } from './ConfigurationService';
import type { LoggingService } from './LoggingService';

export class QuickActionService implements vscode.Disposable {
    private quickPickItems: vscode.QuickPickItem[] = [];

    constructor(
        private configService: ConfigurationService,
        private loggingService?: LoggingService
    ) {
        this.initializeQuickActions();
    }

    private initializeQuickActions(): void {
        this.quickPickItems = [
            {
                label: '$(play) Run Tests with Coverage',
                description: 'Execute test command and refresh coverage data',
                detail: 'Runs the configured test command to generate fresh coverage data',
            },
            {
                label: '$(file-text) Open Coverage Report',
                description: 'Open the HTML coverage report in browser',
                detail: 'Opens the coverage report for detailed analysis',
            },
            {
                label: '$(refresh) Refresh Coverage Data',
                description: 'Manually refresh coverage information',
                detail: 'Reloads coverage data from existing files',
            },
            {
                label: '$(settings-gear) Configure Coverage Settings',
                description: 'Open coverage extension settings',
                detail: 'Adjust thresholds, file paths, and other preferences',
            },
            {
                label: '$(eye) Toggle Gutter Decorations',
                description: 'Show/hide uncovered line indicators',
                detail: 'Toggle visual indicators for uncovered lines in the editor',
            },
            {
                label: '$(mail) Email Error Logs',
                description: 'Send the extension error logs to the developer',
                detail: 'Opens your default email client with the recorded error/failure logs',
            },
            {
                label: '$(output) Show Error Logs',
                description: 'Open the error and failure log panel',
                detail: 'Shows every error or failure the extension has recorded',
            },
            {
                label: '$(save-as) Export Error Logs',
                description: 'Save the error logs to a file',
                detail: 'Exports the full error/failure log report so you can attach it to a report',
            },
            {
                label: '$(trash) Clear Error Logs',
                description: 'Remove the recorded error and failure logs',
                detail: 'Clears the captured error logs and the File Coverage output channel',
            },
        ];
    }

    public async showQuickActions(coverage?: FileCoverage): Promise<void> {
        try {
            const quickPick = vscode.window.createQuickPick();
            quickPick.title = 'File Coverage Actions';
            quickPick.placeholder = 'Choose an action...';

            // Add coverage info to the title if available
            if (coverage) {
                const percentage = coverage.lines.percentage;
                const _color = percentage >= 80 ? 'green' : percentage >= 50 ? 'yellow' : 'red';
                quickPick.title = `File Coverage Actions (${percentage}% coverage)`;
            }

            // Filter items based on configuration
            const errorLogCount = this.loggingService?.getErrorLogs().length ?? 0;
            const availableItems = this.quickPickItems.filter(item => {
                if (item.label.includes('Run Tests') && !this.configService.getRunTestsCommand()) {
                    return false; // Hide if no test command configured
                }

                const needsLogs =
                    item.label.includes('Email Error Logs') ||
                    item.label.includes('Export Error Logs') ||
                    item.label.includes('Clear Error Logs');
                if (needsLogs && errorLogCount === 0) {
                    return false;
                }

                return true;
            });

            quickPick.items = availableItems;
            quickPick.show();

            quickPick.onDidAccept(async () => {
                const selectedItem = quickPick.selectedItems[0];
                if (selectedItem) {
                    await this.executeQuickAction(selectedItem);
                }
                quickPick.dispose();
            });

            quickPick.onDidHide(() => {
                quickPick.dispose();
            });
        } catch (error) {
            this.loggingService?.error('Failed to show quick actions', error);
            vscode.window.showErrorMessage('Failed to show coverage actions');
        }
    }

    private async executeQuickAction(item: vscode.QuickPickItem): Promise<void> {
        try {
            if (item.label.includes('Run Tests')) {
                await this.runTestsWithCoverage();
            } else if (item.label.includes('Open Coverage Report')) {
                await this.openCoverageReport();
            } else if (item.label.includes('Refresh Coverage')) {
                await vscode.commands.executeCommand('fileCoverage.refreshCoverage');
            } else if (item.label.includes('Configure Coverage')) {
                await this.openCoverageSettings();
            } else if (item.label.includes('Toggle Gutter')) {
                await this.toggleGutterDecorations();
            } else if (item.label.includes('Email Error Logs')) {
                await vscode.commands.executeCommand('fileCoverage.emailErrorLogs');
            } else if (item.label.includes('Show Error Logs')) {
                await vscode.commands.executeCommand('fileCoverage.showErrorLogs');
            } else if (item.label.includes('Export Error Logs')) {
                await vscode.commands.executeCommand('fileCoverage.exportErrorLogs');
            } else if (item.label.includes('Clear Error Logs')) {
                await vscode.commands.executeCommand('fileCoverage.clearErrorLogs');
            }
        } catch (error) {
            this.loggingService?.error('Failed to execute quick action', error);
            vscode.window.showErrorMessage(`Failed to execute action: ${item.label}`);
        }
    }

    private async runTestsWithCoverage(): Promise<void> {
        const command = this.configService.getRunTestsCommand();
        if (!command) {
            const result = await vscode.window.showInputBox({
                prompt: 'Enter command to run tests with coverage',
                placeHolder: 'npm test -- --coverage',
                value: 'npm test -- --coverage',
            });

            if (result) {
                await this.configService.updateConfiguration({ runTestsCommand: result });
                await this.executeTestCommand(result);
            }
        } else {
            await this.executeTestCommand(command);
        }
    }

    private async executeTestCommand(command: string): Promise<void> {
        const terminal = vscode.window.createTerminal('Coverage Tests');
        terminal.sendText(command);
        terminal.show();

        vscode.window.showInformationMessage('Running tests with coverage...');

        // Auto-refresh coverage after a delay
        setTimeout(async () => {
            try {
                await vscode.commands.executeCommand('fileCoverage.refreshCoverage');
                vscode.window.showInformationMessage('Coverage data refreshed');
            } catch (error) {
                this.loggingService?.error('Failed to refresh coverage after tests', error);
            }
        }, 5000);
    }

    private async openCoverageReport(): Promise<void> {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (!workspaceFolders) {
            vscode.window.showWarningMessage('No workspace folder found');
            return;
        }

        // Look for common coverage report locations
        const reportPaths = [
            'coverage/lcov-report/index.html',
            'coverage/index.html',
            'coverage/html/index.html',
        ];

        for (const folder of workspaceFolders) {
            for (const reportPath of reportPaths) {
                const fullPath = vscode.Uri.joinPath(folder.uri, reportPath);
                try {
                    await vscode.workspace.fs.stat(fullPath);
                    await vscode.env.openExternal(fullPath);
                    this.loggingService?.info(`Opened coverage report: ${fullPath.toString()}`);
                    return;
                } catch {
                    // Continue searching
                }
            }
        }

        vscode.window.showWarningMessage(
            'No coverage report found. Run tests with coverage first.'
        );
    }

    private async openCoverageSettings(): Promise<void> {
        await vscode.commands.executeCommand('workbench.action.openSettings', 'fileCoverage');
    }

    private async toggleGutterDecorations(): Promise<void> {
        const current = this.configService.getGutterDecorations();
        await this.configService.updateConfiguration({ gutterDecorations: !current });

        const status = !current ? 'enabled' : 'disabled';
        vscode.window.showInformationMessage(`Gutter decorations ${status}`);
    }

    public createQuickActionCodeLens(coverage: FileCoverage, range: vscode.Range): vscode.CodeLens {
        return new vscode.CodeLens(range, {
            title: `$(zap) Coverage Actions (${coverage.lines.percentage}%)`,
            command: 'fileCoverage.showQuickActions',
            arguments: [coverage],
        });
    }

    public dispose(): void {
        // Cleanup if needed
    }
}
