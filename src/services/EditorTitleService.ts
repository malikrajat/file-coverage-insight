import * as vscode from 'vscode';
import { CoverageMetric, type FileCoverage } from '../types/Coverage';
import type { ConfigurationService } from './ConfigurationService';
import type { LoggingService } from './LoggingService';

export class EditorTitleService implements vscode.Disposable {
    private titleDecorations = new Map<string, vscode.Disposable>();

    constructor(
        private configService: ConfigurationService,
        private loggingService?: LoggingService
    ) {}

    public updateEditorTitle(editor: vscode.TextEditor, coverage: FileCoverage | null): void {
        const editorKey = editor.document.uri.toString();

        // Clear existing decoration
        this.clearEditorTitle(editorKey);

        if (!coverage || !this.configService.getShowInStatusBar()) {
            return;
        }

        try {
            const preferredMetric = this.configService.getPreferredMetric();
            const percentage = this.getPercentageForMetric(coverage, preferredMetric);
            const color = this.configService.getColorForPercentage(percentage);

            // Create a custom decoration for the editor title
            const badge = this.createTitleBadge(percentage, color);

            // Store the decoration for cleanup
            this.titleDecorations.set(editorKey, badge);

            this.loggingService?.debug(
                `Updated editor title badge: ${percentage}% for ${editor.document.fileName}`
            );
        } catch (error) {
            this.loggingService?.error('Failed to update editor title', error);
        }
    }

    private createTitleBadge(percentage: number, color: string): vscode.Disposable {
        // Create a status bar item that appears near the editor title
        const statusBarItem = vscode.window.createStatusBarItem(
            vscode.StatusBarAlignment.Right,
            1000 // High priority to appear near the title
        );

        statusBarItem.text = `$(shield) ${percentage}%`;
        statusBarItem.color = color;
        statusBarItem.tooltip = `Coverage: ${percentage}%`;
        statusBarItem.command = 'fileCoverage.refreshCoverage';
        statusBarItem.show();

        return statusBarItem;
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

    public clearEditorTitle(editorKey: string): void {
        const decoration = this.titleDecorations.get(editorKey);
        if (decoration) {
            decoration.dispose();
            this.titleDecorations.delete(editorKey);
        }
    }

    public clearAllEditorTitles(): void {
        for (const [_key, decoration] of this.titleDecorations) {
            decoration.dispose();
        }
        this.titleDecorations.clear();
    }

    public dispose(): void {
        this.clearAllEditorTitles();
    }
}
