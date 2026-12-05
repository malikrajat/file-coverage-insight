import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import type { ErrorLogEntry, LoggingService } from './LoggingService';

const SUPPORT_EMAIL = 'mr.rajatmalik@gmail.com';
const MAX_EMAIL_BODY_LENGTH = 5000;
const ERROR_LOG_PANEL_VIEW_TYPE = 'fileCoverage.errorLogs';

/**
 * Presents captured error/failure logs and provides the user-facing actions:
 * email, export, clear and the log panel itself.
 */
export class ErrorLogService implements vscode.Disposable {
    private panel?: vscode.WebviewPanel;
    private panelDisposables: vscode.Disposable[] = [];
    private readonly errorSubscription: { dispose(): void };

    constructor(
        private readonly context: vscode.ExtensionContext,
        private readonly loggingService: LoggingService
    ) {
        this.errorSubscription = loggingService.onErrorLogged(() => {
            if (this.panel) {
                this.updatePanel();
            }
        });
    }

    public async showErrorLogs(): Promise<void> {
        if (this.panel) {
            this.panel.reveal(vscode.ViewColumn.One);
            this.updatePanel();
            return;
        }

        const panel = vscode.window.createWebviewPanel(
            ERROR_LOG_PANEL_VIEW_TYPE,
            'File Coverage - Error Logs',
            vscode.ViewColumn.One,
            {
                enableScripts: true,
                retainContextWhenHidden: true,
            }
        );

        this.panel = panel;

        panel.onDidDispose(
            () => {
                this.panel = undefined;
                this.panelDisposables = [];
            },
            null,
            this.panelDisposables
        );

        this.panelDisposables.push(
            panel.webview.onDidReceiveMessage(async (message: { command?: string }) => {
                switch (message.command) {
                    case 'email':
                        await this.emailErrorLogs();
                        break;
                    case 'export':
                        await this.exportErrorLogs();
                        break;
                    case 'clear':
                        await this.clearErrorLogs();
                        break;
                    case 'refresh':
                        this.updatePanel();
                        break;
                    case 'openOutput':
                        this.loggingService.show();
                        break;
                }
            })
        );

        this.updatePanel();
    }

    public async emailErrorLogs(): Promise<void> {
        const entries = this.loggingService.getErrorLogs();

        if (entries.length === 0) {
            const action = await vscode.window.showInformationMessage(
                'No error or failure logs have been recorded yet.',
                'Show Error Logs'
            );
            if (action === 'Show Error Logs') {
                await this.showErrorLogs();
            }
            return;
        }

        const subject = `File Coverage Insight error logs (${entries.length} ${
            entries.length === 1 ? 'entry' : 'entries'
        })`;
        const body = this.buildEmailBody(entries);
        const mailtoUri = vscode.Uri.parse(
            `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
                subject
            )}&body=${encodeURIComponent(body)}`
        );

        try {
            const opened = await vscode.env.openExternal(mailtoUri);
            if (!opened) {
                throw new Error('VS Code could not open the default email client');
            }
        } catch (error) {
            this.loggingService.error('Failed to open the default email client', error);

            const action = await vscode.window.showWarningMessage(
                'Could not open your email client. Export the error logs and attach them to an email instead.',
                'Export Error Logs'
            );
            if (action === 'Export Error Logs') {
                await this.exportErrorLogs();
            }
        }
    }

    public async exportErrorLogs(): Promise<void> {
        const entries = this.loggingService.getErrorLogs();
        const report = this.buildReport(entries);
        const stamp = new Date().toISOString().replace(/[:.]/g, '-').replace('T', '_').slice(0, 19);
        const fileName = `file-coverage-error-logs-${stamp}.log`;
        const workspaceFolder = vscode.workspace.workspaceFolders?.[0];

        const defaultUri = workspaceFolder
            ? vscode.Uri.joinPath(workspaceFolder.uri, fileName)
            : vscode.Uri.file(path.join(os.homedir(), fileName));

        const target = await vscode.window.showSaveDialog({
            defaultUri,
            saveLabel: 'Export Error Logs',
            filters: {
                'Log files': ['log'],
                'Text files': ['txt'],
                'All files': ['*'],
            },
        });

        if (!target) {
            return;
        }

        try {
            await vscode.workspace.fs.writeFile(target, Buffer.from(report, 'utf8'));

            const action = await vscode.window.showInformationMessage(
                `Error logs exported to ${target.fsPath}`,
                'Open File',
                'Copy Path'
            );

            if (action === 'Open File') {
                await vscode.window.showTextDocument(target);
            } else if (action === 'Copy Path') {
                await vscode.env.clipboard.writeText(target.fsPath);
            }
        } catch (error) {
            this.loggingService.error('Failed to export error logs', error);
            vscode.window.showErrorMessage(
                'Could not export the error logs. See the File Coverage output channel for details.'
            );
        }
    }

    public async clearErrorLogs(): Promise<void> {
        const entries = this.loggingService.getErrorLogs();

        if (entries.length === 0) {
            const action = await vscode.window.showInformationMessage(
                'There are no error logs to clear.',
                'Open Output Channel'
            );
            if (action === 'Open Output Channel') {
                this.loggingService.show();
            }
            return;
        }

        const entryLabel = `${entries.length} error log ${
            entries.length === 1 ? 'entry' : 'entries'
        }`;
        const choice = await vscode.window.showWarningMessage(
            `Clear ${entryLabel}? This also clears the File Coverage output channel.`,
            { modal: true },
            'Clear Logs'
        );

        if (choice !== 'Clear Logs') {
            return;
        }

        await this.loggingService.clearErrorLogs();
        this.loggingService.clear();
        this.updatePanel();
        vscode.window.showInformationMessage('File Coverage error logs cleared.');
    }

    private updatePanel(): void {
        if (!this.panel) {
            return;
        }

        this.panel.webview.html = this.getHtml(this.loggingService.getErrorLogs());
    }

    private buildReport(entries: readonly ErrorLogEntry[]): string {
        const lines = [
            'File Coverage Insight - Error Log Report',
            '========================================',
            `Generated: ${new Date().toISOString()}`,
            `Extension version: ${this.getExtensionVersion()}`,
            `VS Code version: ${vscode.version || 'unknown'}`,
            `Platform: ${process.platform} ${process.arch}`,
            `Workspace: ${this.getWorkspaceLabel()}`,
            `Recorded entries: ${entries.length}`,
            '',
            'Only error and failure events are recorded. Info/debug output stays in the File Coverage output channel.',
            '',
        ];

        if (entries.length === 0) {
            lines.push('No error or failure logs have been recorded.');
        } else {
            entries.forEach((entry, index) => {
                lines.push(this.formatEntry(entry, index + 1));
            });
        }

        return lines.join('\n');
    }

    private buildEmailBody(entries: readonly ErrorLogEntry[]): string {
        const header = [
            'File Coverage Insight - Error Log Report',
            `Generated: ${new Date().toISOString()}`,
            `Extension version: ${this.getExtensionVersion()}`,
            `VS Code version: ${vscode.version || 'unknown'}`,
            `Platform: ${process.platform} ${process.arch}`,
            `Workspace: ${this.getWorkspaceLabel()}`,
            `Recorded entries: ${entries.length}`,
            '',
        ].join('\n');

        const footer = '\n--\nSent from the File Coverage Insight VS Code extension.\n';
        let body = header;
        let included = 0;

        // Newest entries are the most useful when the email body has to be trimmed.
        for (let index = entries.length - 1; index >= 0; index--) {
            const block = `${this.formatEntry(entries[index], index + 1)}\n`;
            if (body.length + block.length + footer.length > MAX_EMAIL_BODY_LENGTH) {
                break;
            }
            body += block;
            included++;
        }

        if (included < entries.length) {
            const omitted = entries.length - included;
            body += `[${omitted} older ${
                omitted === 1 ? 'entry was' : 'entries were'
            } omitted so the email fits. Use "Export Error Logs" for the full report.]\n`;
        }

        return body + footer;
    }

    private formatEntry(entry: ErrorLogEntry, index: number): string {
        const lines = [`--- [${index}] ${entry.timestamp} ${entry.level.toUpperCase()} ---`];

        if (entry.details) {
            lines.push(entry.message, entry.details);
        } else {
            lines.push(entry.message);
        }

        lines.push('');
        return lines.join('\n');
    }

    private getExtensionVersion(): string {
        const packageJSON = this.context.extension?.packageJSON as { version?: string } | undefined;
        return packageJSON?.version || 'unknown';
    }

    private getWorkspaceLabel(): string {
        const folders = vscode.workspace.workspaceFolders;
        if (!folders || folders.length === 0) {
            return 'none';
        }
        return folders.map(folder => folder.uri.fsPath).join(', ');
    }

    private getHtml(entries: readonly ErrorLogEntry[]): string {
        const nonce = this.createNonce();
        const newestFirst = [...entries].reverse();
        const latest = entries.length
            ? this.formatTimestamp(entries[entries.length - 1].timestamp)
            : '—';

        const cards =
            newestFirst.length === 0
                ? `<div class="empty">
                    <h2>No errors recorded</h2>
                    <p>Only errors and failure cases are recorded here. Info and debug messages stay in the output channel.</p>
                    <button data-action="openOutput" class="secondary">Open Output Channel</button>
                </div>`
                : newestFirst
                      .map((entry, index) => {
                          const number = entries.length - index;
                          const levelClass = entry.level === 'failure' ? 'failure' : 'error';
                          const badge = entry.level === 'failure' ? 'FAILURE' : 'ERROR';
                          const details = entry.details
                              ? `<details><summary>Details</summary><pre>${this.escapeHtml(
                                    entry.details
                                )}</pre></details>`
                              : '';

                          return `<article class="entry ${levelClass}">
                            <div class="entry-head">
                                <span class="badge">${badge}</span>
                                <span class="index">#${number}</span>
                                <time>${this.escapeHtml(
                                    this.formatTimestamp(entry.timestamp)
                                )}</time>
                            </div>
                            <div class="message">${this.escapeHtml(entry.message)}</div>
                            ${details}
                        </article>`;
                      })
                      .join('');

        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>File Coverage Error Logs</title>
    <style>
        :root { color-scheme: light dark; }
        * { box-sizing: border-box; }
        body {
            margin: 0;
            padding: 24px;
            font-family: var(--vscode-font-family);
            font-size: var(--vscode-font-size);
            color: var(--vscode-foreground);
            background: var(--vscode-editor-background);
        }
        header {
            display: flex;
            flex-wrap: wrap;
            gap: 16px;
            align-items: flex-start;
            justify-content: space-between;
            border-bottom: 1px solid var(--vscode-panel-border);
            padding-bottom: 18px;
        }
        h1 { font-size: 22px; margin: 0 0 6px; font-weight: 600; }
        .subtitle { margin: 0; opacity: 0.75; font-size: 12px; }
        .actions { display: flex; flex-wrap: wrap; gap: 8px; }
        button {
            border: 1px solid var(--vscode-button-border, transparent);
            background: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            padding: 6px 12px;
            border-radius: 3px;
            cursor: pointer;
            font: inherit;
            font-size: 12px;
        }
        button:hover:not(:disabled) { background: var(--vscode-button-hoverBackground); }
        button.secondary {
            background: var(--vscode-button-secondaryBackground);
            color: var(--vscode-button-secondaryForeground);
        }
        button.secondary:hover:not(:disabled) { background: var(--vscode-button-secondaryHoverBackground); }
        button:disabled { opacity: 0.5; cursor: not-allowed; }
        .summary { display: flex; gap: 12px; margin: 18px 0; }
        .summary > div {
            flex: 1;
            border: 1px solid var(--vscode-panel-border);
            border-radius: 6px;
            padding: 12px 14px;
            background: var(--vscode-editorWidget-background);
        }
        .summary span {
            display: block;
            font-size: 11px;
            text-transform: uppercase;
            letter-spacing: 0.06em;
            opacity: 0.7;
            margin-bottom: 4px;
        }
        .summary strong { font-size: 15px; font-weight: 600; }
        main { display: flex; flex-direction: column; gap: 10px; }
        .entry {
            border: 1px solid var(--vscode-panel-border);
            border-left: 4px solid var(--vscode-errorForeground);
            border-radius: 6px;
            padding: 12px 14px;
            background: var(--vscode-editorWidget-background);
        }
        .entry.failure { border-left-color: var(--vscode-editorWarning-foreground); }
        .entry-head { display: flex; align-items: center; gap: 8px; font-size: 12px; }
        .badge {
            font-weight: 700;
            font-size: 10px;
            letter-spacing: 0.06em;
            color: var(--vscode-errorForeground);
        }
        .entry.failure .badge { color: var(--vscode-editorWarning-foreground); }
        .index { opacity: 0.6; }
        time { margin-left: auto; opacity: 0.65; font-variant-numeric: tabular-nums; }
        .message {
            margin-top: 8px;
            white-space: pre-wrap;
            line-height: 1.45;
            font-size: 13px;
        }
        details { margin-top: 8px; }
        summary { cursor: pointer; font-size: 12px; opacity: 0.8; }
        pre {
            margin: 8px 0 0;
            padding: 10px;
            overflow: auto;
            max-height: 320px;
            background: var(--vscode-textCodeBlock-background);
            border-radius: 4px;
            font-family: var(--vscode-editor-font-family);
            font-size: 12px;
            white-space: pre-wrap;
            word-break: break-word;
        }
        .empty {
            margin-top: 32px;
            padding: 28px;
            text-align: center;
            border: 1px dashed var(--vscode-panel-border);
            border-radius: 8px;
        }
        .empty h2 { margin: 0 0 8px; font-size: 16px; }
        .empty p { margin: 0 auto 16px; max-width: 520px; opacity: 0.75; }
    </style>
</head>
<body>
    <header>
        <div>
            <h1>Error &amp; failure logs</h1>
            <p class="subtitle">Only errors and failure cases are recorded. Info/debug output stays in the output channel.</p>
        </div>
        <div class="actions">
            <button data-action="email" ${entries.length === 0 ? 'disabled' : ''}>Email Logs</button>
            <button data-action="export">Export Logs</button>
            <button data-action="clear" ${entries.length === 0 ? 'disabled' : ''}>Clear Logs</button>
            <button data-action="refresh" class="secondary">Refresh</button>
            <button data-action="openOutput" class="secondary">Output Channel</button>
        </div>
    </header>
    <section class="summary">
        <div><span>Recorded entries</span><strong>${entries.length}</strong></div>
        <div><span>Latest entry</span><strong>${this.escapeHtml(latest)}</strong></div>
    </section>
    <main>${cards}</main>
    <script nonce="${nonce}">
        const vscode = acquireVsCodeApi();
        document.querySelectorAll('button[data-action]').forEach(button => {
            button.addEventListener('click', () => {
                if (!button.disabled) {
                    vscode.postMessage({ command: button.dataset.action });
                }
            });
        });
    </script>
</body>
</html>`;
    }

    private formatTimestamp(value: string): string {
        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
    }

    private escapeHtml(value: string): string {
        return value
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    private createNonce(): string {
        const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        let nonce = '';
        for (let index = 0; index < 32; index++) {
            nonce += characters.charAt(Math.floor(Math.random() * characters.length));
        }
        return nonce;
    }

    public dispose(): void {
        this.errorSubscription.dispose();
        this.panelDisposables.forEach(disposable => {
            disposable.dispose();
        });
        this.panelDisposables = [];
        this.panel?.dispose();
        this.panel = undefined;
    }
}
