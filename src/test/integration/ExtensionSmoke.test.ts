import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { activate, deactivate } from '../../extension';
import { CoverageParser } from '../../parsers/CoverageParser';
import { ConfigurationService } from '../../services/ConfigurationService';
import { CoverageProvider } from '../../services/CoverageProvider';

/**
 * End-to-end smoke test for the activation path.
 *
 * It drives the real CoverageManager against the coverage report that lives in this
 * repository (`coverage/`), verifying that opening a file produces status bar text,
 * hover content and gutter decorations.
 */

const workspaceRoot = path.resolve(__dirname, '..', '..', '..');
const coverageFile = path.join(workspaceRoot, 'coverage', 'lcov.info');

/** Signature of the event and command handlers the extension registers with VS Code. */
type RegisteredHandler = (...args: any[]) => any;

interface MockStatusBarItem {
    text: string;
    color?: string;
    tooltip?: string;
    command?: string;
    show: jest.Mock;
    hide: jest.Mock;
    dispose: jest.Mock;
}

const statusBarItems: MockStatusBarItem[] = [];
const createdTerminals: any[] = [];
let activeEditor: any = null;
let hoverProvider: any = null;
const registeredHandlers: Record<string, RegisteredHandler> = {};

jest.mock('vscode', () => {
    const disposable = () => ({ dispose: jest.fn() });
    // The factory runs while the extension modules are being imported, so the
    // workspace root is resolved here instead of referencing module-level bindings.
    const root = process.cwd();
    const folder = {
        uri: { fsPath: root, scheme: 'file', toString: () => `file://${root}` },
        name: root.split(/[\\/]/).pop() || 'workspace',
        index: 0,
    };

    const config = {
        get: jest.fn((key: string, defaultValue?: any) => {
            const values: Record<string, any> = {
                coverageFiles: [
                    'coverage/coverage-final.json',
                    'coverage/coverage-summary.json',
                    'coverage/lcov.info',
                ],
                preferredMetric: 'lines',
                thresholds: { red: 50, yellow: 80 },
                refreshOnSave: true,
                showInStatusBar: true,
                runTestsCommand: '',
                gutterDecorations: true,
                autoDetectFramework: true,
                enableFileCoverage: false,
                coverageOnFileOpen: true,
                coverageOnFileChange: true,
                excludePatterns: ['**/*.d.ts', '**/node_modules/**', '**/*.test.*', '**/*.spec.*'],
                disableRealTimeForAngular: true,
                telemetryEnabled: false,
                logLevel: 'error',
            };

            return key in values ? values[key] : defaultValue;
        }),
        update: jest.fn(async () => undefined),
    };

    return {
        workspace: {
            getConfiguration: jest.fn(() => config),
            workspaceFolders: [folder],
            isTrusted: true,
            getWorkspaceFolder: jest.fn(() => folder),
            asRelativePath: jest.fn((uri: any) => path.relative(root, uri.fsPath)),
            onDidOpenTextDocument: jest.fn((handler: RegisteredHandler) => {
                registeredHandlers.onDidOpenTextDocument = handler;
                return disposable();
            }),
            onDidSaveTextDocument: jest.fn((handler: RegisteredHandler) => {
                registeredHandlers.onDidSaveTextDocument = handler;
                return disposable();
            }),
            onDidChangeTextDocument: jest.fn((handler: RegisteredHandler) => {
                registeredHandlers.onDidChangeTextDocument = handler;
                return disposable();
            }),
            onDidChangeConfiguration: jest.fn(() => disposable()),
            onDidGrantWorkspaceTrust: jest.fn(() => disposable()),
            fs: {
                createDirectory: jest.fn(async () => undefined),
                writeFile: jest.fn(async () => undefined),
                stat: jest.fn(async () => ({})),
            },
        },
        window: {
            createStatusBarItem: jest.fn(() => {
                const item: MockStatusBarItem = {
                    text: '',
                    show: jest.fn(),
                    hide: jest.fn(),
                    dispose: jest.fn(),
                };
                statusBarItems.push(item);
                return item;
            }),
            createTextEditorDecorationType: jest.fn(() => ({ dispose: jest.fn() })),
            createOutputChannel: jest.fn(() => ({
                appendLine: jest.fn(),
                show: jest.fn(),
                clear: jest.fn(),
                dispose: jest.fn(),
            })),
            createTerminal: jest.fn(() => {
                const terminal = { sendText: jest.fn(), show: jest.fn(), dispose: jest.fn() };
                createdTerminals.push(terminal);
                return terminal;
            }),
            showInformationMessage: jest.fn(async () => undefined),
            showWarningMessage: jest.fn(async () => undefined),
            showErrorMessage: jest.fn(async () => undefined),
            onDidChangeActiveTextEditor: jest.fn((handler: RegisteredHandler) => {
                registeredHandlers.onDidChangeActiveTextEditor = handler;
                return disposable();
            }),
            get activeTextEditor() {
                return activeEditor;
            },
        },
        commands: {
            registerCommand: jest.fn((command: string, handler: RegisteredHandler) => {
                registeredHandlers[command] = handler;
                return disposable();
            }),
            executeCommand: jest.fn(async () => undefined),
        },
        languages: {
            registerHoverProvider: jest.fn((_selector: any, provider: any) => {
                hoverProvider = provider;
                return disposable();
            }),
        },
        env: { openExternal: jest.fn(async () => true) },
        StatusBarAlignment: { Left: 1, Right: 2 },
        OverviewRulerLane: { Left: 1, Center: 2, Right: 4, Full: 7 },
        ConfigurationTarget: { Global: 1, Workspace: 2, WorkspaceFolder: 3 },
        Disposable: jest.fn(() => ({ dispose: jest.fn() })),
        Uri: {
            file: jest.fn((filePath: string) => ({
                fsPath: filePath,
                scheme: 'file',
                toString: () => `file://${filePath}`,
            })),
            parse: jest.fn((value: string) => ({
                fsPath: value,
                scheme: 'file',
                toString: () => value,
            })),
            joinPath: jest.fn((base: any, ...segments: string[]) => {
                const joined = path.join(base.fsPath, ...segments);
                return { fsPath: joined, scheme: 'file', toString: () => `file://${joined}` };
            }),
        },
        Range: jest.fn(
            (startLine: number, startChar: number, endLine: number, endChar: number) => ({
                start: { line: startLine, character: startChar },
                end: { line: endLine, character: endChar },
            })
        ),
        Position: jest.fn((line: number, character: number) => ({ line, character })),
        MarkdownString: jest.fn(function (this: any) {
            this.value = '';
            this.appendMarkdown = (text: string) => {
                this.value += text;
                return this;
            };
        }),
        Hover: jest.fn(function (this: any, contents: any, range?: any) {
            this.contents = contents;
            this.range = range;
        }),
    };
});

const describeOrSkip = fs.existsSync(coverageFile) ? describe : describe.skip;

describeOrSkip('Extension smoke test (real coverage report)', () => {
    const context = {
        subscriptions: [] as any[],
        globalState: { get: jest.fn(), update: jest.fn(async () => undefined) },
        globalStorageUri: { fsPath: path.join(workspaceRoot, '.smoke-storage'), scheme: 'file' },
    } as any;

    let editor: any;
    let document: any;
    let decorationCalls: any[] = [];

    beforeAll(async () => {
        // setup.ts stubs fs.promises for the unit tests; this suite needs the real one
        const realFs = jest.requireActual<typeof import('fs')>('fs');
        (fs.promises as any).stat = realFs.promises.stat;
        (fs.promises as any).readFile = realFs.promises.readFile;
        (fs.promises as any).readdir = realFs.promises.readdir;

        const filePath = path.join(workspaceRoot, 'src', 'services', 'ConfigurationService.ts');
        document = {
            uri: { fsPath: filePath, scheme: 'file', toString: () => `file://${filePath}` },
            fileName: filePath,
            languageId: 'typescript',
            isClosed: false,
            lineCount: 400,
            lineAt: () => ({ text: 'const value = 1;' }),
        };

        editor = {
            document,
            setDecorations: jest.fn((type: any, ranges: any[]) => {
                decorationCalls.push({ type, ranges });
            }),
        };
        activeEditor = editor;

        await activate(context);
    });

    afterAll(() => {
        deactivate();
    });

    beforeEach(() => {
        jest.clearAllMocks();
        decorationCalls = [];
    });

    it('registers the commands and the hover provider', () => {
        expect(Object.keys(registeredHandlers)).toEqual(
            expect.arrayContaining([
                'fileCoverage.refreshCoverage',
                'fileCoverage.toggleCoverage',
                'fileCoverage.runTests',
                'fileCoverage.showQuickActions',
                'fileCoverage.showFrameworkInfo',
            ])
        );
        expect(hoverProvider).not.toBeNull();
    });

    it('shows coverage in the status bar when a file is opened', async () => {
        await registeredHandlers.onDidOpenTextDocument(document);

        const visibleItem = statusBarItems.find(item => item.show.mock.calls.length > 0);
        expect(visibleItem).toBeDefined();

        // Expected value comes from the same report the extension reads, so the assertion
        // stays valid when the repository's own coverage numbers change.
        const parser = new CoverageParser();
        const parsed = parser.parseLcovCoverage(fs.readFileSync(coverageFile, 'utf8'));
        const expected = [...parsed.entries()].find(([key]) =>
            key.endsWith('services/ConfigurationService.ts')
        )?.[1];
        expect(expected).toBeDefined();

        expect(visibleItem!.text).toContain(`${expected!.lines.percentage}%`);
        expect(visibleItem!.tooltip).toContain('Coverage for ConfigurationService.ts');
        expect(visibleItem!.tooltip).toContain('Jest');
    });

    it('provides a per-line hover using the line data from the LCOV report', async () => {
        await registeredHandlers.onDidOpenTextDocument(document);

        const hover = await hoverProvider.provideHover(
            document,
            { line: 0, character: 0 },
            { isCancellationRequested: false }
        );

        expect(hover).toBeTruthy();
        const markdown = hover.contents.value;
        expect(markdown).toContain('Line Coverage');
        expect(markdown).toContain('| Metric | Coverage | Status |');
        expect(markdown).toContain('Branches');
    });

    it('decorates uncovered lines when gutter decorations are enabled', async () => {
        await registeredHandlers.onDidOpenTextDocument(document);

        // DecorationService debounces decoration updates by 250ms
        await new Promise(resolve => setTimeout(resolve, 400));

        const populated = decorationCalls.find(call => call.ranges.length > 0);
        expect(populated).toBeDefined();
        expect(populated.ranges.length).toBeGreaterThan(0);
    });

    it('explains how to generate coverage for a file that has none', async () => {
        const uncoveredPath = path.join(workspaceRoot, 'src', 'ui', 'SomeNewView.ts');
        const uncoveredDocument = {
            ...document,
            uri: {
                fsPath: uncoveredPath,
                scheme: 'file',
                toString: () => `file://${uncoveredPath}`,
            },
            fileName: uncoveredPath,
        };
        activeEditor = { ...editor, document: uncoveredDocument };

        await registeredHandlers.onDidOpenTextDocument(uncoveredDocument);

        // Status bar: readable state, and clicking it opens the help flow
        const visibleItem = statusBarItems.find(item => item.show.mock.calls.length > 0);
        expect(visibleItem).toBeDefined();
        expect(visibleItem!.text).toContain('No Coverage');
        expect(visibleItem!.command).toBe('fileCoverage.showNoCoverageHelp');
        expect(visibleItem!.tooltip).toContain('No coverage data for SomeNewView.ts');
        expect(visibleItem!.tooltip).toContain('Click for step-by-step help');

        // Hover: explains what to run instead of showing nothing
        const hover = await hoverProvider.provideHover(
            uncoveredDocument,
            { line: 0, character: 0 },
            { isCancellationRequested: false }
        );
        expect(hover).toBeTruthy();
        const markdown = hover.contents.value;
        expect(markdown).toContain('No coverage data for `SomeNewView.ts`');
        expect(markdown).toContain('npx jest --coverage');
        expect(markdown).toContain('Run Tests with Coverage');

        activeEditor = editor;
    });

    it('resolves one entry per file across Jest, Istanbul and LCOV reports', async () => {
        const vscode = require('vscode');
        const originalFolders = vscode.workspace.workspaceFolders;
        const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'file-coverage-insight-'));

        try {
            const sourceFile = path.join(tempRoot, 'src', 'app.ts');
            const coverageDir = path.join(tempRoot, 'coverage');
            fs.mkdirSync(path.dirname(sourceFile), { recursive: true });
            fs.mkdirSync(coverageDir, { recursive: true });
            fs.writeFileSync(sourceFile, 'export const a = 1;\nexport const b = 2;\n', 'utf8');

            // Jest coverage-summary.json: absolute key, aggregate counters only
            fs.writeFileSync(
                path.join(coverageDir, 'coverage-summary.json'),
                JSON.stringify({
                    total: {},
                    [sourceFile]: {
                        lines: { total: 2, covered: 1, pct: 50 },
                        functions: { total: 1, covered: 1, pct: 100 },
                        branches: { total: 0, covered: 0, pct: 100 },
                        statements: { total: 2, covered: 1, pct: 50 },
                    },
                }),
                'utf8'
            );

            // Istanbul coverage-final.json: absolute key with line detail
            fs.writeFileSync(
                path.join(coverageDir, 'coverage-final.json'),
                JSON.stringify({
                    [sourceFile]: {
                        path: sourceFile,
                        statementMap: {
                            '0': { start: { line: 1, column: 0 }, end: { line: 1, column: 20 } },
                            '1': { start: { line: 2, column: 0 }, end: { line: 2, column: 20 } },
                        },
                        fnMap: {},
                        branchMap: {},
                        s: { '0': 3, '1': 0 },
                        f: {},
                        b: {},
                    },
                }),
                'utf8'
            );

            // LCOV: project-relative key with DA line records
            fs.writeFileSync(
                path.join(coverageDir, 'lcov.info'),
                'SF:src/app.ts\nDA:1,3\nDA:2,0\nLF:2\nLH:1\nFNF:0\nFNH:0\nBRF:0\nBRH:0\nend_of_record\n',
                'utf8'
            );

            const tempFolder = {
                uri: { fsPath: tempRoot, scheme: 'file', toString: () => `file://${tempRoot}` },
                name: 'temp-workspace',
                index: 0,
            };
            vscode.workspace.workspaceFolders = [tempFolder];
            vscode.workspace.getWorkspaceFolder = jest.fn(() => tempFolder);

            const provider = new CoverageProvider(new ConfigurationService());
            await provider.refreshCoverage();

            const report = provider.getCoverageReport();
            // All three formats describe the same file, so only one entry may exist
            expect(report?.files.size).toBe(1);

            const coverage = await provider.getCoverageForFile(sourceFile);
            expect(coverage).not.toBeNull();
            expect(coverage!.lines.percentage).toBe(50);
            // Line detail survives and is not shadowed by coverage-summary.json
            expect(coverage!.lines.details).toEqual([
                { line: 1, count: 3, covered: true },
                { line: 2, count: 0, covered: false },
            ]);

            provider.dispose();
        } finally {
            vscode.workspace.workspaceFolders = originalFolders;
            fs.rmSync(tempRoot, { recursive: true, force: true });
        }
    });
});
