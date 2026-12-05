import type * as vscode from 'vscode';
import type { ConfigurationService } from '../services/ConfigurationService';
import { StatusBarService } from '../services/StatusBarService';
import {
    CoverageMetric,
    type CoverageReport,
    type FileCoverage,
    TestFramework,
} from '../types/Coverage';

interface ConfigOverrides {
    showInStatusBar?: boolean;
    preferredMetric?: CoverageMetric;
    thresholds?: { red: number; yellow: number };
}

function createConfigService(overrides: ConfigOverrides = {}): ConfigurationService {
    const thresholds = overrides.thresholds ?? { red: 50, yellow: 80 };

    return {
        getShowInStatusBar: () => overrides.showInStatusBar ?? true,
        getPreferredMetric: () => overrides.preferredMetric ?? CoverageMetric.Lines,
        getThresholds: () => thresholds,
        getColorForPercentage: (percentage: number) =>
            percentage < thresholds.red
                ? '#f44336'
                : percentage < thresholds.yellow
                  ? '#ff9800'
                  : '#4caf50',
        getIconForPercentage: (percentage: number) =>
            percentage < thresholds.red
                ? '$(error)'
                : percentage < thresholds.yellow
                  ? '$(warning)'
                  : '$(check)',
    } as unknown as ConfigurationService;
}

function createCoverage(lines = 82, functions = 74, branches = 75, statements = 82): FileCoverage {
    return {
        filePath: '/workspace/src/app.ts',
        lines: { total: 100, covered: lines, percentage: lines, details: [] },
        functions: { total: 100, covered: functions, percentage: functions },
        branches: { total: 100, covered: branches, percentage: branches },
        statements: { total: 100, covered: statements, percentage: statements },
    };
}

function createReport(): CoverageReport {
    return {
        files: new Map(),
        timestamp: new Date(),
        projectType: 'node' as CoverageReport['projectType'],
        testFramework: TestFramework.Jest,
        frameworkDetection: {
            projectType: 'node' as CoverageReport['projectType'],
            testFramework: TestFramework.Jest,
            confidence: 70,
            detectedFrom: ['package.json', 'jest.config.js'],
        },
    };
}

describe('StatusBarService', () => {
    let context: vscode.ExtensionContext;

    beforeEach(() => {
        context = { subscriptions: [] } as unknown as vscode.ExtensionContext;
    });

    it('shows the preferred metric with a threshold icon and colour', () => {
        const service = new StatusBarService(context, createConfigService());
        const item = (service as any).statusBarItem;

        service.updateCoverage(createCoverage(), '/workspace/src/app.ts');

        expect(item.text).toBe('$(check) 82%');
        expect(item.color).toBe('#4caf50');
        expect(item.show).toHaveBeenCalled();
    });

    it('follows the configured metric', () => {
        const service = new StatusBarService(
            context,
            createConfigService({ preferredMetric: CoverageMetric.Branches })
        );
        const item = (service as any).statusBarItem;

        service.updateCoverage(createCoverage(82, 74, 41), '/workspace/src/app.ts');

        expect(item.text).toBe('$(error) 41%');
        expect(item.color).toBe('#f44336');
    });

    it('reports every metric and the detected framework in the tooltip', () => {
        const service = new StatusBarService(context, createConfigService());
        const item = (service as any).statusBarItem;

        service.updateCoverage(createCoverage(), '/workspace/src/app.ts', createReport());

        expect(item.text).toContain('(Jest)');
        expect(item.tooltip).toContain('Coverage for app.ts');
        expect(item.tooltip).toContain('Lines: 82/100 (82%)');
        expect(item.tooltip).toContain('Functions: 74/100 (74%)');
        expect(item.tooltip).toContain('Branches: 75/100 (75%)');
        expect(item.tooltip).toContain('Statements: 82/100 (82%)');
        expect(item.tooltip).toContain('Framework: Jest');
        expect(item.tooltip).toContain('Confidence: 70%');
        expect(item.tooltip).toContain('Detected from: package.json, jest.config.js');
    });

    it('shows a "no coverage" state when the file has no entry', () => {
        const service = new StatusBarService(context, createConfigService());
        const item = (service as any).statusBarItem;

        service.updateCoverage(null, '/workspace/src/app.ts');

        expect(item.text).toContain('No Coverage');
        expect(item.tooltip).toContain('No coverage data for app.ts');
        expect(item.show).toHaveBeenCalled();
    });

    it('tells the user which command generates coverage when no report exists', () => {
        const service = new StatusBarService(context, createConfigService());
        const item = (service as any).statusBarItem;

        service.updateCoverage(null, '/workspace/src/app.ts', undefined, {
            hasReports: false,
            suggestedCommand: 'npx jest --coverage',
            searchedPaths: ['/workspace/coverage/coverage-final.json'],
        });

        expect(item.tooltip).toContain('No coverage report was found');
        expect(item.tooltip).toContain('npx jest --coverage');
        expect(item.tooltip).toContain('/workspace/coverage/coverage-final.json');
        expect(item.tooltip).toContain('Click for step-by-step help');
        // clicking the item opens the help flow instead of a silent refresh
        expect(item.command).toBe('fileCoverage.showNoCoverageHelp');
    });

    it('explains when a report exists but does not contain the file', () => {
        const service = new StatusBarService(context, createConfigService());
        const item = (service as any).statusBarItem;

        service.updateCoverage(null, '/workspace/src/app.ts', undefined, {
            hasReports: true,
            suggestedCommand: 'npx vitest run --coverage',
            searchedPaths: [],
        });

        expect(item.tooltip).toContain('A coverage report exists');
        expect(item.tooltip).toContain('npx vitest run --coverage');
        expect(item.tooltip).not.toContain('Looked for:');
    });

    it('restores the refresh command once coverage is available again', () => {
        const service = new StatusBarService(context, createConfigService());
        const item = (service as any).statusBarItem;

        service.updateCoverage(null, '/workspace/src/app.ts');
        expect(item.command).toBe('fileCoverage.showNoCoverageHelp');

        service.updateCoverage(createCoverage(), '/workspace/src/app.ts');
        expect(item.command).toBe('fileCoverage.refreshCoverage');
    });

    it('hides itself when the setting is disabled', () => {
        const service = new StatusBarService(
            context,
            createConfigService({ showInStatusBar: false })
        );
        const item = (service as any).statusBarItem;

        service.updateCoverage(createCoverage(), '/workspace/src/app.ts');

        expect(item.hide).toHaveBeenCalled();
        expect(item.show).not.toHaveBeenCalled();
    });

    it('supports the loading and error states', () => {
        const service = new StatusBarService(context, createConfigService());
        const item = (service as any).statusBarItem;

        service.showLoading('Running coverage for app.ts...');
        expect(item.text).toContain('$(loading~spin)');
        expect(item.text).toContain('app.ts');

        service.showError('$(error) Coverage Error');
        expect(item.text).toBe('$(error) Coverage Error');
        expect(item.color).toBe('#ff6b6b');
    });

    it('clears the framework label when the report is unknown', () => {
        const service = new StatusBarService(context, createConfigService());
        const item = (service as any).statusBarItem;

        service.updateCoverage(createCoverage(), '/workspace/src/app.ts');
        expect(item.text).not.toContain('(Jest)');
        expect(item.text).not.toContain('(Unknown)');

        service.setFramework(TestFramework.Vitest);
        service.updateCoverage(createCoverage(), '/workspace/src/app.ts');
        expect(item.text).toContain('(Vitest)');
    });

    it('disposes the status bar item', () => {
        const service = new StatusBarService(context, createConfigService());
        const item = (service as any).statusBarItem;

        service.dispose();

        expect(item.dispose).toHaveBeenCalled();
    });
});
