import * as path from 'path';
import * as vscode from 'vscode';
import {
    CoverageMetric,
    type CoverageReport,
    type FileCoverage,
    TestFramework,
} from '../types/Coverage';
import type { ConfigurationService } from './ConfigurationService';

export interface MissingCoverageContext {
    /** Whether any coverage report exists in the workspace. */
    hasReports: boolean;
    /** Command that would generate coverage for the detected framework. */
    suggestedCommand: string;
    /** Report paths that were probed. */
    searchedPaths: string[];
}

export class StatusBarService implements vscode.Disposable {
    private statusBarItem: vscode.StatusBarItem;
    private currentFramework: TestFramework = TestFramework.Unknown;
    private readonly missingCoverageCommand = 'fileCoverage.showNoCoverageHelp';

    constructor(
        context: vscode.ExtensionContext,
        private configService: ConfigurationService
    ) {
        this.statusBarItem = vscode.window.createStatusBarItem(
            vscode.StatusBarAlignment.Right,
            100
        );
        this.statusBarItem.command = 'fileCoverage.refreshCoverage';
        context.subscriptions.push(this.statusBarItem);
    }

    public updateCoverage(
        coverage: FileCoverage | null,
        fileName: string,
        coverageReport?: CoverageReport,
        missingCoverage?: MissingCoverageContext
    ): void {
        if (!this.configService.getShowInStatusBar()) {
            this.hide();
            return;
        }

        if (!coverage) {
            this.showNoCoverage(fileName, missingCoverage);
            return;
        }

        // Restore the normal click behaviour once data is available again
        this.statusBarItem.command = 'fileCoverage.refreshCoverage';

        // Update current framework if provided
        if (coverageReport) {
            this.currentFramework = coverageReport.testFramework;
        }

        const preferredMetric = this.configService.getPreferredMetric();
        const percentage = this.getPercentageForMetric(coverage, preferredMetric);
        const icon = this.configService.getIconForPercentage(percentage);
        const color = this.configService.getColorForPercentage(percentage);

        // Include framework in status bar text
        const frameworkText = this.getFrameworkDisplayText();
        this.statusBarItem.text = `${icon} ${percentage}%${frameworkText}`;
        this.statusBarItem.color = color;
        this.statusBarItem.tooltip = this.createTooltip(coverage, fileName, coverageReport);
        this.statusBarItem.show();
    }

    public setFramework(framework: TestFramework): void {
        this.currentFramework = framework;
    }

    public showNoCoverage(fileName: string, missingCoverage?: MissingCoverageContext): void {
        const baseName = path.basename(fileName);

        this.statusBarItem.text = '$(question) No Coverage';
        this.statusBarItem.color = '#888888';
        this.statusBarItem.tooltip = this.createMissingCoverageTooltip(baseName, missingCoverage);
        this.statusBarItem.command = this.missingCoverageCommand;
        this.statusBarItem.show();
    }

    private createMissingCoverageTooltip(
        baseName: string,
        missingCoverage?: MissingCoverageContext
    ): string {
        const lines = [`No coverage data for ${baseName} yet`, ''];

        if (missingCoverage?.hasReports) {
            lines.push(
                'A coverage report exists, but it has no entry for this file.',
                'Run your tests again to regenerate it:'
            );
        } else {
            lines.push(
                'No coverage report was found in this workspace.',
                'Generate one first by running your tests with coverage:'
            );
        }

        lines.push('', `  ${missingCoverage?.suggestedCommand ?? 'npm test -- --coverage'}`, '');

        if (!missingCoverage?.hasReports && missingCoverage?.searchedPaths.length) {
            lines.push('Looked for:');
            for (const searchedPath of missingCoverage.searchedPaths.slice(0, 4)) {
                lines.push(`  ${searchedPath}`);
            }
            lines.push('');
        }

        lines.push('Click for step-by-step help.');

        return lines.join('\n');
    }

    public showError(message?: string): void {
        this.statusBarItem.text = message || '$(error) Coverage Error';
        this.statusBarItem.color = '#ff6b6b';
        this.statusBarItem.tooltip = 'Failed to load coverage data. Click to refresh.';
        this.statusBarItem.show();
    }

    public showLoading(message: string): void {
        this.statusBarItem.text = `$(loading~spin) ${message}`;
        this.statusBarItem.color = '#ffa500';
        this.statusBarItem.tooltip = 'Running coverage analysis...';
        this.statusBarItem.show();
    }

    public hide(): void {
        this.statusBarItem.hide();
    }

    private getPercentageForMetric(coverage: FileCoverage, metric: CoverageMetric): number {
        switch (metric) {
            case CoverageMetric.Lines:
                return coverage.lines.percentage;
            case CoverageMetric.Functions:
                return coverage.functions.percentage;
            case CoverageMetric.Branches:
                return coverage.branches.percentage;
            case CoverageMetric.Statements:
                return coverage.statements.percentage;
            default:
                return coverage.lines.percentage;
        }
    }

    private createTooltip(
        coverage: FileCoverage,
        fileName: string,
        coverageReport?: CoverageReport
    ): string {
        const baseName = path.basename(fileName);
        const preferredMetric = this.configService.getPreferredMetric();
        const thresholds = this.configService.getThresholds();

        const tooltipLines = [`Coverage for ${baseName}`, ''];

        // Add framework information if available
        if (coverageReport?.frameworkDetection) {
            const detection = coverageReport.frameworkDetection;
            tooltipLines.push(
                `Framework: ${this.getFrameworkDisplayName(detection.testFramework)}`
            );
            tooltipLines.push(`Project: ${this.getProjectTypeDisplayName(detection.projectType)}`);

            if (detection.confidence > 0) {
                tooltipLines.push(`Confidence: ${detection.confidence}%`);
            }

            if (detection.detectedFrom.length > 0) {
                tooltipLines.push(`Detected from: ${detection.detectedFrom.join(', ')}`);
            }

            tooltipLines.push('');
        }

        tooltipLines.push(
            `Lines: ${coverage.lines.covered}/${coverage.lines.total} (${coverage.lines.percentage}%)`,
            `Functions: ${coverage.functions.covered}/${coverage.functions.total} (${coverage.functions.percentage}%)`,
            `Branches: ${coverage.branches.covered}/${coverage.branches.total} (${coverage.branches.percentage}%)`,
            `Statements: ${coverage.statements.covered}/${coverage.statements.total} (${coverage.statements.percentage}%)`,
            '',
            `Preferred metric: ${preferredMetric}`,
            `Thresholds: Red < ${thresholds.red}% < Yellow < ${thresholds.yellow}% ≤ Green`,
            '',
            'Click to refresh coverage data'
        );

        return tooltipLines.join('\n');
    }

    private getFrameworkDisplayText(): string {
        if (this.currentFramework === TestFramework.Unknown) {
            return '';
        }
        return ` (${this.getFrameworkDisplayName(this.currentFramework)})`;
    }

    private getFrameworkDisplayName(framework: TestFramework): string {
        switch (framework) {
            case TestFramework.Jest:
                return 'Jest';
            case TestFramework.Vitest:
                return 'Vitest';
            case TestFramework.Karma:
                return 'Karma';
            case TestFramework.Jasmine:
                return 'Jasmine';
            case TestFramework.Mocha:
                return 'Mocha';
            default:
                return 'Unknown';
        }
    }

    private getProjectTypeDisplayName(projectType: any): string {
        switch (projectType) {
            case 'angular':
                return 'Angular';
            case 'react':
                return 'React';
            case 'vue':
                return 'Vue';
            case 'node':
                return 'Node.js';
            default:
                return 'Unknown';
        }
    }

    public dispose(): void {
        this.statusBarItem.dispose();
    }
}
