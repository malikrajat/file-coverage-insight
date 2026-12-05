import * as vscode from 'vscode';
import { ErrorLogService } from '../services/ErrorLogService';
import { LoggingService } from '../services/LoggingService';

jest.mock('vscode', () => {
    const outputChannel = {
        appendLine: jest.fn(),
        show: jest.fn(),
        clear: jest.fn(),
        dispose: jest.fn(),
    };
    const webview = {
        html: '',
        onDidReceiveMessage: jest.fn(() => ({ dispose: jest.fn() })),
    };
    const panel = {
        webview,
        reveal: jest.fn(),
        onDidDispose: jest.fn(() => ({ dispose: jest.fn() })),
        dispose: jest.fn(),
    };

    return {
        workspace: {
            getConfiguration: jest.fn(() => ({
                get: jest.fn((key: string, defaultValue?: any) =>
                    key === 'logLevel' ? 'info' : defaultValue
                ),
            })),
            onDidChangeConfiguration: jest.fn(() => ({ dispose: jest.fn() })),
            workspaceFolders: [
                {
                    uri: {
                        fsPath: 'C:\\workspace',
                        scheme: 'file',
                        toString: () => 'file:///c%3A/workspace',
                    },
                    name: 'workspace',
                    index: 0,
                },
            ],
            fs: {
                writeFile: jest.fn(async () => undefined),
            },
        },
        window: {
            createOutputChannel: jest.fn(() => outputChannel),
            createWebviewPanel: jest.fn(() => panel),
            showInformationMessage: jest.fn(async () => undefined),
            showWarningMessage: jest.fn(async () => undefined),
            showErrorMessage: jest.fn(),
            showSaveDialog: jest.fn(async () => ({
                fsPath: 'C:\\tmp\\file-coverage-error-logs.log',
                scheme: 'file',
            })),
            showTextDocument: jest.fn(),
        },
        env: {
            openExternal: jest.fn(async () => true),
            clipboard: { writeText: jest.fn(async () => undefined) },
        },
        Uri: {
            parse: jest.fn((value: string) => ({
                fsPath: value,
                scheme: 'file',
                toString: () => value,
            })),
            file: jest.fn((value: string) => ({
                fsPath: value,
                scheme: 'file',
                toString: () => `file://${value}`,
            })),
            joinPath: jest.fn((base: any, ...segments: string[]) => ({
                fsPath: `${base.fsPath}\\${segments.join('\\')}`,
                scheme: 'file',
            })),
        },
        ViewColumn: { One: 1 },
        version: '1.90.0',
    };
});

function getVscodeMock(): any {
    return vscode as any;
}

describe('Error and failure logs', () => {
    const context = {
        globalState: {
            get: jest.fn(),
            update: jest.fn(async () => undefined),
        },
        extension: {
            packageJSON: { version: '1.0.1' },
        },
    } as any;

    let loggingService: LoggingService;
    let errorLogService: ErrorLogService;

    beforeEach(async () => {
        jest.clearAllMocks();

        loggingService = LoggingService.getInstance();
        loggingService.initialize(context);
        await loggingService.clearErrorLogs();

        errorLogService = new ErrorLogService(context, loggingService);
    });

    afterEach(() => {
        errorLogService.dispose();
    });

    it('records errors and failures but ignores info, warnings and debug messages', () => {
        loggingService.info('info message');
        loggingService.warn('warning message');
        loggingService.debug('debug message');

        expect(loggingService.getErrorLogs()).toHaveLength(0);

        loggingService.error('Something broke', new Error('stack details'));
        loggingService.failure('Coverage run failed', { file: 'app.ts' });

        const logs = loggingService.getErrorLogs();
        expect(logs).toHaveLength(2);
        expect(logs[0].level).toBe('error');
        expect(logs[0].message).toBe('Something broke');
        expect(logs[0].details).toContain('stack details');
        expect(logs[1].level).toBe('failure');
        expect(logs[1].details).toContain('app.ts');
    });

    it('notifies subscribers until they unsubscribe', () => {
        const listener = jest.fn();
        const subscription = loggingService.onErrorLogged(listener);

        loggingService.error('first');
        expect(listener).toHaveBeenCalledTimes(1);

        subscription.dispose();
        loggingService.error('second');
        expect(listener).toHaveBeenCalledTimes(1);
    });

    it('persists entries to extension storage and clears them', async () => {
        loggingService.error('persist me');

        expect(context.globalState.update).toHaveBeenCalledWith(
            'fileCoverage.errorLogs',
            expect.arrayContaining([expect.objectContaining({ message: 'persist me' })])
        );

        await loggingService.clearErrorLogs();

        expect(loggingService.getErrorLogs()).toHaveLength(0);
        expect(context.globalState.update).toHaveBeenLastCalledWith('fileCoverage.errorLogs', []);
    });

    it('opens a panel that lists the recorded logs', async () => {
        loggingService.error('Something broke');
        loggingService.failure('A coverage run failed');

        await errorLogService.showErrorLogs();

        const vscodeMock = getVscodeMock();
        expect(vscodeMock.window.createWebviewPanel).toHaveBeenCalled();

        const panel = vscodeMock.window.createWebviewPanel();
        expect(panel.webview.html).toContain('Something broke');
        expect(panel.webview.html).toContain('A coverage run failed');
        expect(panel.webview.html).toContain('data-action="email"');
        expect(panel.webview.html).toContain('data-action="export"');
        expect(panel.webview.html).toContain('data-action="clear"');
    });

    it('opens the default email client with a mailto link containing the logs', async () => {
        loggingService.error('Something broke');

        await errorLogService.emailErrorLogs();

        const vscodeMock = getVscodeMock();
        expect(vscodeMock.env.openExternal).toHaveBeenCalledTimes(1);

        const mailto = vscodeMock.env.openExternal.mock.calls[0][0].toString();
        expect(mailto).toContain('mailto:mr.rajatmalik@gmail.com');
        expect(mailto).toContain('Something%20broke');
    });

    it('does not open an email when nothing has been recorded', async () => {
        await errorLogService.emailErrorLogs();

        const vscodeMock = getVscodeMock();
        expect(vscodeMock.env.openExternal).not.toHaveBeenCalled();
    });

    it('exports the full report to the selected file', async () => {
        loggingService.error('Something broke');

        await errorLogService.exportErrorLogs();

        const vscodeMock = getVscodeMock();
        expect(vscodeMock.workspace.fs.writeFile).toHaveBeenCalledTimes(1);

        const [target, content] = vscodeMock.workspace.fs.writeFile.mock.calls[0];
        expect(target.fsPath).toContain('file-coverage-error-logs');
        expect(content.toString('utf8')).toContain('Something broke');
        expect(content.toString('utf8')).toContain('Recorded entries: 1');
    });

    it('clears the captured logs and the output channel after confirmation', async () => {
        loggingService.error('Something broke');
        const vscodeMock = getVscodeMock();
        vscodeMock.window.showWarningMessage.mockResolvedValueOnce('Clear Logs');

        await errorLogService.clearErrorLogs();

        expect(loggingService.getErrorLogs()).toHaveLength(0);
        expect(vscodeMock.window.createOutputChannel().clear).toHaveBeenCalled();
    });
});
