import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import type { ConfigurationService } from '../services/ConfigurationService';
import { CoverageProvider } from '../services/CoverageProvider';

function createConfigService(coverageFiles: string[]): ConfigurationService {
    return {
        getCoverageFiles: () => coverageFiles,
    } as unknown as ConfigurationService;
}

const DEFAULT_FILES = [
    'coverage/coverage-final.json',
    'coverage/coverage-summary.json',
    'coverage/lcov.info',
];

describe('CoverageProvider', () => {
    let workspaceRoot: string;
    let coverageDir: string;
    let sourceFile: string;
    let folder: vscode.WorkspaceFolder;

    beforeAll(() => {
        // setup.ts stubs fs.promises for the unit tests; this suite reads a real temp folder
        const realFs = jest.requireActual<typeof import('fs')>('fs');
        (fs.promises as any).stat = realFs.promises.stat;
        (fs.promises as any).readFile = realFs.promises.readFile;
    });

    beforeEach(() => {
        workspaceRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'fci-provider-'));
        coverageDir = path.join(workspaceRoot, 'coverage');
        sourceFile = path.join(workspaceRoot, 'src', 'app.ts');
        fs.mkdirSync(path.dirname(sourceFile), { recursive: true });
        fs.mkdirSync(coverageDir, { recursive: true });
        fs.writeFileSync(sourceFile, 'export const a = 1;\nexport const b = 2;\n', 'utf8');

        folder = {
            uri: {
                fsPath: workspaceRoot,
                scheme: 'file',
                toString: () => `file://${workspaceRoot}`,
            },
            name: 'temp-workspace',
            index: 0,
        } as unknown as vscode.WorkspaceFolder;

        (vscode.workspace as any).workspaceFolders = [folder];
        (vscode.workspace.getWorkspaceFolder as jest.Mock).mockReturnValue(folder);
    });

    afterEach(() => {
        fs.rmSync(workspaceRoot, { recursive: true, force: true });
    });

    function writeSummary(pct: number, key: string = sourceFile) {
        // The parser recomputes the percentage from covered/total, so the fixture has to
        // keep both consistent.
        fs.writeFileSync(
            path.join(coverageDir, 'coverage-summary.json'),
            JSON.stringify({
                total: {},
                [key]: {
                    lines: { total: 100, covered: pct, pct },
                    functions: { total: 100, covered: 100, pct: 100 },
                    branches: { total: 100, covered: 50, pct: 50 },
                    statements: { total: 100, covered: pct, pct },
                },
            }),
            'utf8'
        );
    }

    function writeLcov(content: string) {
        fs.writeFileSync(path.join(coverageDir, 'lcov.info'), content, 'utf8');
    }

    function createProvider(coverageFiles = DEFAULT_FILES): CoverageProvider {
        return new CoverageProvider(createConfigService(coverageFiles));
    }

    it('returns a null report when no coverage files exist', async () => {
        const provider = createProvider();
        (vscode.workspace as any).workspaceFolders = [];

        await provider.refreshCoverage();

        expect(provider.getCoverageReport()).toBeNull();
        expect(await provider.getCoverageForFile(sourceFile)).toBeNull();
        provider.dispose();
    });

    it('parses an LCOV report and resolves the open file', async () => {
        writeLcov('SF:src/app.ts\nDA:1,4\nDA:2,0\nLF:2\nLH:1\nend_of_record\n');

        const provider = createProvider();
        await provider.refreshCoverage();

        const coverage = await provider.getCoverageForFile(sourceFile);
        expect(coverage).not.toBeNull();
        expect(coverage?.lines.percentage).toBe(50);
        expect(coverage?.lines.details).toEqual([
            { line: 1, count: 4, covered: true },
            { line: 2, count: 0, covered: false },
        ]);
        provider.dispose();
    });

    it('resolves a file when the report stores an absolute path', async () => {
        writeSummary(80);

        const provider = createProvider();
        await provider.refreshCoverage();

        expect(provider.getCoverageReport()?.files.size).toBe(1);
        expect((await provider.getCoverageForFile(sourceFile))?.lines.percentage).toBe(80);
        provider.dispose();
    });

    it('resolves a file when the report stores a file:// URL', async () => {
        const fileUrl = `file:///${sourceFile.replace(/\\/g, '/')}`;
        fs.writeFileSync(
            path.join(coverageDir, 'coverage-final.json'),
            JSON.stringify({
                [fileUrl]: {
                    path: fileUrl,
                    statementMap: {
                        '0': { start: { line: 1, column: 0 }, end: { line: 1, column: 10 } },
                        '1': { start: { line: 2, column: 0 }, end: { line: 2, column: 10 } },
                    },
                    fnMap: {},
                    branchMap: {},
                    s: { '0': 2, '1': 0 },
                    f: {},
                    b: {},
                },
            }),
            'utf8'
        );

        const provider = createProvider();
        await provider.refreshCoverage();

        const coverage = await provider.getCoverageForFile(sourceFile);
        expect(coverage?.lines.percentage).toBe(50);
        expect(coverage?.lines.details).toHaveLength(2);
        provider.dispose();
    });

    it('matches by file name when only a bare name is available', async () => {
        writeSummary(45, 'app.ts');

        const provider = createProvider();
        await provider.refreshCoverage();

        expect((await provider.getCoverageForFile(sourceFile))?.lines.percentage).toBe(45);
        provider.dispose();
    });

    it('merges every report into a single entry and keeps the line detail', async () => {
        // Same file described three different ways, in an order where the aggregate-only
        // report is parsed last.
        fs.writeFileSync(
            path.join(coverageDir, 'coverage-final.json'),
            JSON.stringify({
                [sourceFile]: {
                    path: sourceFile,
                    statementMap: {
                        '0': { start: { line: 1, column: 0 }, end: { line: 1, column: 10 } },
                        '1': { start: { line: 2, column: 0 }, end: { line: 2, column: 10 } },
                    },
                    fnMap: {},
                    branchMap: {},
                    s: { '0': 9, '1': 0 },
                    f: {},
                    b: {},
                },
            }),
            'utf8'
        );
        writeLcov('SF:src/app.ts\nDA:1,9\nDA:2,0\nLF:2\nLH:1\nend_of_record\n');
        writeSummary(12);

        const provider = createProvider([
            'coverage/coverage-summary.json',
            'coverage/lcov.info',
            'coverage/coverage-final.json',
        ]);
        await provider.refreshCoverage();

        const report = provider.getCoverageReport();
        expect(report?.files.size).toBe(1);

        const coverage = await provider.getCoverageForFile(sourceFile);
        expect(coverage?.lines.percentage).toBe(50);
        expect(coverage?.lines.details).toHaveLength(2);
        provider.dispose();
    });

    it('keeps a detailed entry when a later report only has aggregates', async () => {
        writeLcov('SF:src/app.ts\nDA:1,3\nDA:2,1\nLF:2\nLH:2\nend_of_record\n');
        writeSummary(20);

        const provider = createProvider(['coverage/lcov.info', 'coverage/coverage-summary.json']);
        await provider.refreshCoverage();

        const coverage = await provider.getCoverageForFile(sourceFile);
        expect(coverage?.lines.percentage).toBe(100);
        expect(coverage?.lines.details).toHaveLength(2);
        provider.dispose();
    });

    it('supports glob patterns in the configured report paths', async () => {
        const nestedDir = path.join(workspaceRoot, 'packages', 'core', 'coverage');
        fs.mkdirSync(nestedDir, { recursive: true });
        fs.writeFileSync(
            path.join(nestedDir, 'lcov.info'),
            'SF:src/app.ts\nDA:1,1\nDA:2,0\nLF:2\nLH:1\nend_of_record\n',
            'utf8'
        );

        const provider = createProvider(['packages/*/coverage/lcov.info']);
        await provider.refreshCoverage();

        expect((await provider.getCoverageForFile(sourceFile))?.lines.percentage).toBe(50);
        provider.dispose();
    });

    it('returns null for a file that is not in any report', async () => {
        writeSummary(80);

        const provider = createProvider();
        await provider.refreshCoverage();

        expect(
            await provider.getCoverageForFile(path.join(workspaceRoot, 'src', 'other.ts'))
        ).toBeNull();
        provider.dispose();
    });

    it('ignores reports that cannot be parsed', async () => {
        fs.writeFileSync(path.join(coverageDir, 'coverage-summary.json'), '{not json', 'utf8');
        writeLcov('SF:src/app.ts\nDA:1,1\nDA:2,1\nLF:2\nLH:2\nend_of_record\n');

        const provider = createProvider();
        await provider.refreshCoverage();

        expect((await provider.getCoverageForFile(sourceFile))?.lines.percentage).toBe(100);
        provider.dispose();
    });
});
