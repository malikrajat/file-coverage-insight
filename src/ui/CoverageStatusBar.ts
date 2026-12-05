import * as vscode from 'vscode';
import type { FileCoverage } from '../types/Coverage';

export interface CoverageStatusBarOptions {
    alignment?: vscode.StatusBarAlignment;
    priority?: number;
    command?: string;
}

export class CoverageStatusBar implements vscode.Disposable {
    private statusBarItem: vscode.StatusBarItem;
    private readonly options: CoverageStatusBarOptions;

    constructor(options: CoverageStatusBarOptions = {}) {
        this.options = {
            alignment: vscode.StatusBarAlignment.Right,
            priority: 100,
            command: 'fileCoverageInsight.refreshCoverage',
            ...options,
        };

        this.statusBarItem = vscode.window.createStatusBarItem(
            this.options.alignment!,
            this.options.priority!
        );

        if (this.options.command) {
            this.statusBarItem.command = this.options.command;
        }
    }

    public show(coverage: FileCoverage, fileName: string): void {
        const percentage = coverage.lines.percentage;

        this.statusBarItem.text = `$(shield) ${percentage}%`;
        this.statusBarItem.color = this.getColorForPercentage(percentage);
        this.statusBarItem.tooltip = this.createTooltip(coverage, fileName);
        this.statusBarItem.show();
    }

    public showError(message: string = 'Coverage Error'): void {
        this.statusBarItem.text = `$(error) ${message}`;
        this.statusBarItem.color = '#ff6b6b';
        this.statusBarItem.tooltip = 'Failed to load coverage data. Click to refresh.';
        this.statusBarItem.show();
    }

    public showLoading(): void {
        this.statusBarItem.text = '$(loading~spin) Loading...';
        this.statusBarItem.color = '#888888';
        this.statusBarItem.tooltip = 'Loading coverage data...';
        this.statusBarItem.show();
    }

    public hide(): void {
        this.statusBarItem.hide();
    }

    private getColorForPercentage(percentage: number): string {
        if (percentage >= 80) return '#4caf50';
        if (percentage >= 60) return '#ff9800';
        return '#f44336';
    }

    private createTooltip(coverage: FileCoverage, fileName: string): string {
        return [
            `Coverage for ${fileName}`,
            '',
            `Lines: ${coverage.lines.covered}/${coverage.lines.total} (${coverage.lines.percentage}%)`,
            `Functions: ${coverage.functions.covered}/${coverage.functions.total} (${coverage.functions.percentage}%)`,
            `Branches: ${coverage.branches.covered}/${coverage.branches.total} (${coverage.branches.percentage}%)`,
            `Statements: ${coverage.statements.covered}/${coverage.statements.total} (${coverage.statements.percentage}%)`,
            '',
            'Click to refresh coverage data',
        ].join('\n');
    }

    public dispose(): void {
        this.statusBarItem.dispose();
    }
}
