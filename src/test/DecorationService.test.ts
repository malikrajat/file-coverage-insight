import * as vscode from 'vscode';
import type { ConfigurationService } from '../services/ConfigurationService';
import { DecorationService } from '../services/DecorationService';
import type { FileCoverage, LineDetail } from '../types/Coverage';

function createConfigService(gutterDecorations: boolean): ConfigurationService {
    return {
        getGutterDecorations: () => gutterDecorations,
    } as unknown as ConfigurationService;
}

function createCoverage(details: LineDetail[]): FileCoverage {
    const covered = details.filter(detail => detail.covered).length;

    return {
        filePath: '/workspace/src/app.ts',
        lines: {
            total: details.length,
            covered,
            percentage: details.length > 0 ? Math.round((covered / details.length) * 100) : 0,
            details,
        },
        functions: { total: 0, covered: 0, percentage: 0 },
        branches: { total: 0, covered: 0, percentage: 0 },
        statements: { total: 0, covered: 0, percentage: 0 },
    };
}

function createEditor(lineCount = 100): vscode.TextEditor {
    return {
        document: {
            uri: { toString: () => 'file:///workspace/src/app.ts' },
            lineCount,
            isClosed: false,
            fileName: '/workspace/src/app.ts',
        },
        setDecorations: jest.fn(),
    } as unknown as vscode.TextEditor;
}

const flushDebounce = () => new Promise(resolve => setTimeout(resolve, 350));

describe('DecorationService', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('creates the two decoration types on construction', () => {
        new DecorationService(createConfigService(true));

        expect(vscode.window.createTextEditorDecorationType).toHaveBeenCalledTimes(2);
    });

    it('does not decorate when the setting is disabled', async () => {
        const service = new DecorationService(createConfigService(false));
        const editor = createEditor();

        service.updateDecorations(editor, createCoverage([{ line: 5, count: 0, covered: false }]));
        await flushDebounce();

        expect(editor.setDecorations).toHaveBeenCalledWith(expect.anything(), []);
    });

    it('highlights uncovered lines using zero-based editor ranges', async () => {
        const service = new DecorationService(createConfigService(true));
        const editor = createEditor();

        service.updateDecorations(
            editor,
            createCoverage([
                { line: 3, count: 0, covered: false },
                { line: 9, count: 0, covered: false },
                { line: 12, count: 5, covered: true },
            ])
        );
        await flushDebounce();

        const [firstType, firstRanges] = (editor.setDecorations as jest.Mock).mock.calls[0];
        expect(firstType).toBeDefined();
        expect(firstRanges).toHaveLength(2);
        expect(firstRanges[0].start.line).toBe(2);
        expect(firstRanges[1].start.line).toBe(8);
    });

    it('separately highlights covered lines with a low execution count', async () => {
        const service = new DecorationService(createConfigService(true));
        const editor = createEditor();

        service.updateDecorations(
            editor,
            createCoverage([
                { line: 1, count: 1, covered: true },
                { line: 2, count: 2, covered: true },
                { line: 3, count: 7, covered: true },
            ])
        );
        await flushDebounce();

        const calls = (editor.setDecorations as jest.Mock).mock.calls;
        const lowCountRanges = calls[1][1];
        expect(lowCountRanges).toHaveLength(2);
        expect(lowCountRanges.map((range: vscode.Range) => range.start.line)).toEqual([0, 1]);
    });

    it('ignores lines beyond the end of the document', async () => {
        const service = new DecorationService(createConfigService(true));
        const editor = createEditor(10);

        service.updateDecorations(
            editor,
            createCoverage([
                { line: 4, count: 0, covered: false },
                { line: 400, count: 0, covered: false },
            ])
        );
        await flushDebounce();

        const uncoveredRanges = (editor.setDecorations as jest.Mock).mock.calls[0][1];
        expect(uncoveredRanges).toHaveLength(1);
        expect(uncoveredRanges[0].start.line).toBe(3);
    });

    it('caps the number of decorated lines for very large files', async () => {
        const service = new DecorationService(createConfigService(true));
        const editor = createEditor(2000);
        const details = Array.from({ length: 900 }, (_, index) => ({
            line: index + 1,
            count: 0,
            covered: false,
        }));

        service.updateDecorations(editor, createCoverage(details));
        await flushDebounce();

        const uncoveredRanges = (editor.setDecorations as jest.Mock).mock.calls[0][1];
        expect(uncoveredRanges).toHaveLength(500);
    });

    it('tracks and clears active decorations per editor', async () => {
        const service = new DecorationService(createConfigService(true));
        const editor = createEditor();

        service.updateDecorations(editor, createCoverage([{ line: 1, count: 0, covered: false }]));
        await flushDebounce();
        expect(service.getDecorationStats().activeEditors).toBe(1);

        service.clearDecorations(editor);
        expect(service.getDecorationStats().activeEditors).toBe(0);
        expect(editor.setDecorations).toHaveBeenLastCalledWith(expect.anything(), []);
    });

    it('returns no decorations when the report has no line data', async () => {
        const service = new DecorationService(createConfigService(true));
        const editor = createEditor();

        service.updateDecorations(editor, createCoverage([]));
        await flushDebounce();

        expect(editor.setDecorations).toHaveBeenCalledWith(expect.anything(), []);
    });

    it('writes real gutter icons into extension storage during initialisation', async () => {
        const service = new DecorationService(createConfigService(true));
        const context = {
            globalStorageUri: { fsPath: '/storage', scheme: 'file' },
        } as unknown as vscode.ExtensionContext;

        await service.initialize(context);

        expect(vscode.workspace.fs.createDirectory).toHaveBeenCalled();
        expect(vscode.workspace.fs.writeFile).toHaveBeenCalledTimes(2);
        // 2 types at construction + 2 rebuilt so they can point at the icon files
        expect(vscode.window.createTextEditorDecorationType).toHaveBeenCalledTimes(4);
    });
});
