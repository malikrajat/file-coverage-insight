import type * as vscode from 'vscode';
import type { ConfigurationService } from '../services/ConfigurationService';
import { CoverageHoverProvider } from '../services/CoverageHoverProvider';
import {
    type CoverageReport,
    type FileCoverage,
    ProjectType,
    TestFramework,
} from '../types/Coverage';

function createConfigService(thresholds = { red: 50, yellow: 80 }): ConfigurationService {
    return {
        getThresholds: () => thresholds,
        getColorForPercentage: (percentage: number) =>
            percentage < thresholds.red
                ? '#f44336'
                : percentage < thresholds.yellow
                  ? '#ff9800'
                  : '#4caf50',
    } as unknown as ConfigurationService;
}

function createCoverage(lines: FileCoverage['lines']['details']): FileCoverage {
    const covered = lines.filter(detail => detail.covered).length;

    return {
        filePath: '/workspace/src/app.ts',
        lines: {
            total: lines.length,
            covered,
            percentage: lines.length ? Math.round((covered / lines.length) * 100) : 0,
            details: lines,
        },
        functions: { total: 2, covered: 1, percentage: 50 },
        branches: { total: 4, covered: 1, percentage: 25 },
        statements: { total: 3, covered: 2, percentage: 67 },
    };
}

function createDocument(fsPath = '/workspace/src/app.ts'): vscode.TextDocument {
    return {
        uri: { fsPath, toString: () => `file://${fsPath}` },
        fileName: fsPath,
        languageId: 'typescript',
        lineAt: () => ({ text: 'const value = 1;' }),
    } as unknown as vscode.TextDocument;
}

function createReport(): CoverageReport {
    return {
        files: new Map(),
        timestamp: new Date(),
        projectType: ProjectType.Angular,
        testFramework: TestFramework.Karma,
        frameworkDetection: {
            projectType: ProjectType.Angular,
            testFramework: TestFramework.Karma,
            confidence: 65,
            detectedFrom: ['angular.json'],
        },
    };
}

const position = (line: number) => ({ line, character: 0 }) as vscode.Position;
const token = { isCancellationRequested: false } as vscode.CancellationToken;
const markdownOf = (hover: vscode.Hover) => (hover.contents as any).value as string;

describe('CoverageHoverProvider', () => {
    it('explains how to generate coverage when no report exists', () => {
        const provider = new CoverageHoverProvider(createConfigService());
        provider.updateWorkspaceContext({
            reportsFound: false,
            searchedReportPaths: [
                '/workspace/coverage/coverage-final.json',
                '/workspace/coverage/lcov.info',
            ],
            suggestedCommand: 'npx jest --coverage',
            frameworkLabel: 'Jest',
        });

        const markdown = markdownOf(
            provider.provideHover(createDocument(), position(0), token) as vscode.Hover
        );

        expect(markdown).toContain('No coverage data for');
        expect(markdown).toContain('npx jest --coverage');
        expect(markdown).toContain('Jest');
        expect(markdown).toContain('No coverage report was found');
        expect(markdown).toContain('/workspace/coverage/coverage-final.json');
        expect(markdown).toContain('Run Tests with Coverage');
        expect(markdown).toContain('fileCoverage.refreshCoverage');
    });

    it('explains that an existing report does not mention the file', () => {
        const provider = new CoverageHoverProvider(createConfigService());
        provider.updateWorkspaceContext({
            reportsFound: true,
            searchedReportPaths: ['/workspace/coverage/lcov.info'],
            suggestedCommand: 'npx vitest run --coverage',
            frameworkLabel: 'Vitest',
        });

        const markdown = markdownOf(
            provider.provideHover(createDocument(), position(0), token) as vscode.Hover
        );

        expect(markdown).toContain('was found');
        expect(markdown).toContain('no entry for this file');
        expect(markdown).toContain('npx vitest run --coverage');
    });

    it('stays quiet for excluded files', () => {
        const provider = new CoverageHoverProvider(createConfigService());

        const testFile = createDocument('/workspace/src/app.test.ts');
        const declarationFile = createDocument('/workspace/src/types.d.ts');
        const nodeModulesFile = createDocument('/workspace/node_modules/pkg/index.js');
        const jsonFile = {
            ...createDocument('/workspace/package.json'),
            languageId: 'json',
        } as unknown as vscode.TextDocument;

        expect(provider.provideHover(testFile, position(0), token)).toBeNull();
        expect(provider.provideHover(declarationFile, position(0), token)).toBeNull();
        expect(provider.provideHover(nodeModulesFile, position(0), token)).toBeNull();
        expect(provider.provideHover(jsonFile, position(0), token)).toBeNull();
    });

    it('describes a covered line, including its execution count', () => {
        const provider = new CoverageHoverProvider(createConfigService());
        provider.updateCoverageData(
            '/workspace/src/app.ts',
            createCoverage([{ line: 1, count: 7, covered: true }])
        );

        const markdown = markdownOf(
            provider.provideHover(createDocument(), position(0), token) as vscode.Hover
        );

        expect(markdown).toContain('Line Coverage');
        expect(markdown).toContain('Line 1:');
        expect(markdown).toContain('Covered');
        expect(markdown).toContain('7 times');
    });

    it('warns when a covered line ran fewer than three times', () => {
        const provider = new CoverageHoverProvider(createConfigService());
        provider.updateCoverageData(
            '/workspace/src/app.ts',
            createCoverage([{ line: 1, count: 1, covered: true }])
        );

        const markdown = markdownOf(
            provider.provideHover(createDocument(), position(0), token) as vscode.Hover
        );

        expect(markdown).toContain('1 time');
        expect(markdown).toContain('Low execution count');
    });

    it('flags an uncovered line', () => {
        const provider = new CoverageHoverProvider(createConfigService());
        provider.updateCoverageData(
            '/workspace/src/app.ts',
            createCoverage([{ line: 4, count: 0, covered: false }])
        );

        const markdown = markdownOf(
            provider.provideHover(createDocument(), position(3), token) as vscode.Hover
        );

        expect(markdown).toContain('Uncovered');
        expect(markdown).toContain('not covered by any tests');
    });

    it('falls back to the file summary for lines without detail', () => {
        const provider = new CoverageHoverProvider(createConfigService());
        provider.updateCoverageData(
            '/workspace/src/app.ts',
            createCoverage([{ line: 1, count: 1, covered: true }])
        );

        const markdown = markdownOf(
            provider.provideHover(createDocument(), position(50), token) as vscode.Hover
        );

        expect(markdown).toContain('File Coverage Summary');
        expect(markdown).toContain('| Metric | Coverage | Status |');
        expect(markdown).toContain('Lines');
        expect(markdown).toContain('Functions');
        expect(markdown).toContain('Branches');
        expect(markdown).toContain('Statements');
    });

    it('includes framework, project type and confidence when a report is available', () => {
        const provider = new CoverageHoverProvider(createConfigService());
        provider.updateCoverageData('/workspace/src/app.ts', createCoverage([]));
        provider.updateCoverageReport(createReport());

        const markdown = markdownOf(
            provider.provideHover(createDocument(), position(0), token) as vscode.Hover
        );

        expect(markdown).toContain('Framework:** Karma');
        expect(markdown).toContain('Project Type:** Angular');
        expect(markdown).toContain('Detection Confidence:** 65%');
    });

    it('matches file paths case-insensitively and across separators', () => {
        const provider = new CoverageHoverProvider(createConfigService());
        provider.updateCoverageData(
            'D:\\Workspace\\Src\\App.TS',
            createCoverage([{ line: 2, count: 3, covered: true }])
        );

        const hover = provider.provideHover(
            createDocument('d:/workspace/src/app.ts'),
            position(1),
            token
        );

        expect(hover).not.toBeNull();
        expect(markdownOf(hover as vscode.Hover)).toContain('Line 2');
    });

    it('clears cached coverage data', () => {
        const provider = new CoverageHoverProvider(createConfigService());
        provider.updateCoverageData('/workspace/src/app.ts', createCoverage([]));

        provider.clearCoverageData('/workspace/src/app.ts');
        expect(
            markdownOf(provider.provideHover(createDocument(), position(0), token) as vscode.Hover)
        ).toContain('No coverage data for');

        provider.updateCoverageData('/workspace/src/app.ts', createCoverage([]));
        provider.clearCoverageData();
        expect(
            markdownOf(provider.provideHover(createDocument(), position(0), token) as vscode.Hover)
        ).toContain('No coverage data for');
    });
});
