import * as vscode from 'vscode';
import type { LoggingService } from './LoggingService';

/**
 * Handles workspace trust validation before executing potentially unsafe operations
 * Ensures user consent before running test commands or accessing sensitive files
 */
export class WorkspaceTrustService {
    private static instance: WorkspaceTrustService;
    private readonly logger: LoggingService;

    private constructor(logger: LoggingService) {
        this.logger = logger;
    }

    public static getInstance(logger?: LoggingService): WorkspaceTrustService {
        if (!WorkspaceTrustService.instance) {
            if (!logger) {
                throw new Error('WorkspaceTrustService requires logger for initialization');
            }
            WorkspaceTrustService.instance = new WorkspaceTrustService(logger);
        }
        return WorkspaceTrustService.instance;
    }

    /**
     * Check if the workspace is trusted
     */
    public isWorkspaceTrusted(): boolean {
        try {
            // VS Code API for workspace trust (available in VS Code 1.57+)
            if (vscode.workspace.isTrusted !== undefined) {
                return vscode.workspace.isTrusted;
            }

            // Fallback: assume trusted if API not available
            this.logger.debug('Workspace trust API not available, assuming trusted');
            return true;
        } catch (error) {
            this.logger.warn('Failed to check workspace trust, assuming trusted', error);
            return true;
        }
    }

    /**
     * Validate workspace trust before executing commands
     */
    public async validateTrustForCommand(commandName: string): Promise<boolean> {
        if (this.isWorkspaceTrusted()) {
            this.logger.debug(`Workspace trusted, allowing command: ${commandName}`);
            return true;
        }

        this.logger.warn(`Workspace not trusted, blocking command: ${commandName}`);

        const result = await vscode.window.showWarningMessage(
            `File Coverage cannot execute "${commandName}" in an untrusted workspace. This is for your security.`,
            'Trust Workspace',
            'Learn More'
        );

        if (result === 'Trust Workspace') {
            // Open workspace trust settings
            await vscode.commands.executeCommand('workbench.action.manageTrustedDomain');
            return false; // User needs to manually trust and retry
        } else if (result === 'Learn More') {
            vscode.env.openExternal(
                vscode.Uri.parse('https://code.visualstudio.com/docs/editor/workspace-trust')
            );
            return false;
        }

        return false;
    }

    /**
     * Validate workspace trust before file operations
     */
    public async validateTrustForFileOperation(
        operation: string,
        filePath: string
    ): Promise<boolean> {
        if (this.isWorkspaceTrusted()) {
            this.logger.debug(
                `Workspace trusted, allowing file operation: ${operation} on ${filePath}`
            );
            return true;
        }

        this.logger.warn(
            `Workspace not trusted, blocking file operation: ${operation} on ${filePath}`
        );

        // For file operations, we can be more permissive with read-only operations
        if (operation === 'read') {
            const result = await vscode.window.showInformationMessage(
                'File Coverage is running in restricted mode due to workspace trust settings. Some features may be limited.',
                'Trust Workspace',
                'Continue Anyway'
            );

            if (result === 'Trust Workspace') {
                await vscode.commands.executeCommand('workbench.action.manageTrustedDomain');
                return false;
            } else if (result === 'Continue Anyway') {
                return true; // Allow read operations even in untrusted workspace
            }

            return false;
        }

        // Block write operations in untrusted workspaces
        vscode.window
            .showWarningMessage(
                `File Coverage cannot perform "${operation}" operations in an untrusted workspace.`,
                'Trust Workspace'
            )
            .then(result => {
                if (result === 'Trust Workspace') {
                    vscode.commands.executeCommand('workbench.action.manageTrustedDomain');
                }
            });

        return false;
    }

    /**
     * Get trust status for display
     */
    public getTrustStatus(): { trusted: boolean; message: string } {
        const trusted = this.isWorkspaceTrusted();

        return {
            trusted,
            message: trusted
                ? 'Workspace is trusted - all features available'
                : 'Workspace is not trusted - some features are restricted',
        };
    }

    /**
     * Listen for workspace trust changes
     */
    public onTrustChanged(callback: (trusted: boolean) => void): vscode.Disposable {
        // VS Code API for workspace trust changes (available in VS Code 1.57+)
        if (vscode.workspace.onDidGrantWorkspaceTrust) {
            return vscode.workspace.onDidGrantWorkspaceTrust(() => {
                const trusted = this.isWorkspaceTrusted();
                this.logger.info(`Workspace trust changed: ${trusted ? 'trusted' : 'not trusted'}`);
                callback(trusted);
            });
        }

        // Fallback: return empty disposable
        return new vscode.Disposable(() => {});
    }
}
