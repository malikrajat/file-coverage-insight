// Jest setup file for VS Code extension testing

// Mock VS Code API
const mockVscode = {
    workspace: {
        getConfiguration: jest.fn(),
        workspaceFolders: [],
        onDidOpenTextDocument: jest.fn(),
        onDidChangeConfiguration: jest.fn(),
        onDidSaveTextDocument: jest.fn(),
        onDidChangeTextDocument: jest.fn(),
        onDidGrantWorkspaceTrust: jest.fn(),
        isTrusted: true,
        getWorkspaceFolder: jest.fn(),
        asRelativePath: jest.fn((uri: any) => uri.fsPath),
        fs: {
            stat: jest.fn(),
            createDirectory: jest.fn(async () => undefined),
            writeFile: jest.fn(async () => undefined),
        },
    },
    window: {
        createStatusBarItem: jest.fn(() => ({
            text: '',
            color: '',
            tooltip: '',
            command: '',
            show: jest.fn(),
            hide: jest.fn(),
            dispose: jest.fn(),
        })),
        createTextEditorDecorationType: jest.fn(() => ({
            key: `decoration-${Math.random()}`,
            dispose: jest.fn(),
        })),
        showInformationMessage: jest.fn(),
        showErrorMessage: jest.fn(),
        showWarningMessage: jest.fn(),
        showInputBox: jest.fn(),
        createOutputChannel: jest.fn(() => ({
            appendLine: jest.fn(),
            show: jest.fn(),
            dispose: jest.fn(),
        })),
        createQuickPick: jest.fn(() => ({
            title: '',
            placeholder: '',
            items: [],
            selectedItems: [],
            show: jest.fn(),
            hide: jest.fn(),
            dispose: jest.fn(),
            onDidAccept: jest.fn(),
            onDidHide: jest.fn(),
        })),
        createTerminal: jest.fn(() => ({
            sendText: jest.fn(),
            show: jest.fn(),
            dispose: jest.fn(),
        })),
        activeTextEditor: null,
        onDidChangeActiveTextEditor: jest.fn(),
    },
    commands: {
        registerCommand: jest.fn(),
        executeCommand: jest.fn(),
    },
    languages: {
        registerHoverProvider: jest.fn(),
    },
    env: {
        openExternal: jest.fn(),
    },
    StatusBarAlignment: {
        Left: 1,
        Right: 2,
    },
    ConfigurationTarget: {
        Global: 1,
        Workspace: 2,
        WorkspaceFolder: 3,
    },
    OverviewRulerLane: {
        Left: 1,
        Center: 2,
        Right: 4,
        Full: 7,
    },
    Uri: {
        file: jest.fn((path: string) => ({
            fsPath: path,
            scheme: 'file',
            toString: () => `file://${path}`,
        })),
        joinPath: jest.fn((base, ...segments) => ({
            fsPath: `${base.fsPath}/${segments.join('/')}`,
            scheme: 'file',
        })),
        parse: jest.fn((uri: string) => ({
            fsPath: uri.replace('file://', ''),
            scheme: 'file',
        })),
    },
    Range: jest.fn((startLine, startChar, endLine, endChar) => ({
        start: { line: startLine, character: startChar },
        end: { line: endLine, character: endChar },
    })),
    Position: jest.fn((line, character) => ({ line, character })),
    MarkdownString: jest.fn(function (this: any, value?: string) {
        this.value = value || '';
        this.isTrusted = false;
        this.supportHtml = false;
        this.appendMarkdown = (value: string) => {
            this.value += value;
            return this;
        };
        return this;
    }),
    Hover: jest.fn((contents, range) => ({ contents, range })),
    CodeLens: jest.fn((range, command) => ({ range, command })),
};

// Mock the vscode module
jest.mock('vscode', () => mockVscode, { virtual: true });

// Mock only fs.promises (used by the framework detection / coverage providers) while
// keeping the rest of the fs module intact for tests that read fixture files.
jest.mock('fs', () => {
    const actualFs = jest.requireActual('fs');

    return {
        ...actualFs,
        promises: {
            ...actualFs.promises,
            readFile: jest.fn(),
            stat: jest.fn(),
        },
    };
});

// Global test utilities
(global as any).mockVscode = mockVscode;
