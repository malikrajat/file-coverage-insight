import * as vscode from 'vscode';
import type { CoverageReport, FileCoverage, LineDetail } from '../types/Coverage';
import type { ConfigurationService } from './ConfigurationService';
import type { LoggingService } from './LoggingService';

export interface CoverageWorkspaceContext {
    /** Whether any coverage report was found in the workspace at all. */
    reportsFound: boolean;
    /** Report paths that were probed, shown to the user when nothing was found. */
    searchedReportPaths: string[];
    /** Command that would generate coverage for the detected framework. */
    suggestedCommand: string;
    /** Human readable framework name, e.g. "Jest". */
    frameworkLabel: string;
}

export class CoverageHoverProvider implements vscode.HoverProvider, vscode.Disposable {
    private coverageData = new Map<string, FileCoverage>();
    private coverageReport: CoverageReport | null = null;
    private workspaceContext: CoverageWorkspaceContext = {
        reportsFound: false,
        searchedReportPaths: [],
        suggestedCommand: 'npm test -- --coverage',
        frameworkLabel: 'Unknown',
    };

    constructor(
        private configService: ConfigurationService,
        private loggingService?: LoggingService
    ) {}

    public updateCoverageData(filePath: string, coverage: FileCoverage): void {
        this.coverageData.set(this.normalizePath(filePath), coverage);
    }

    public updateCoverageReport(report: CoverageReport | null): void {
        this.coverageReport = report;
    }

    public updateWorkspaceContext(context: CoverageWorkspaceContext): void {
        this.workspaceContext = context;
    }

    public clearCoverageData(filePath?: string): void {
        if (filePath) {
            this.coverageData.delete(this.normalizePath(filePath));
        } else {
            this.coverageData.clear();
        }
    }

    public provideHover(
        document: vscode.TextDocument,
        position: vscode.Position,
        _token: vscode.CancellationToken
    ): vscode.ProviderResult<vscode.Hover> {
        try {
            const filePath = this.normalizePath(document.uri.fsPath);
            const coverage = this.coverageData.get(filePath);

            if (!coverage) {
                return this.createMissingCoverageHover(document);
            }

            const lineNumber = position.line + 1; // Convert to 1-based
            const lineDetail = this.getLineDetail(coverage, lineNumber);

            if (!lineDetail) {
                return this.createFileCoverageHover(coverage, document);
            }

            return this.createLineCoverageHover(lineDetail, coverage, document, position);
        } catch (error) {
            this.loggingService?.error('Failed to provide hover', error);
            return null;
        }
    }

    /**
     * Shown when the file in front of the user has no coverage yet, so the extension
     * explains how to produce the report instead of silently doing nothing.
     */
    private createMissingCoverageHover(document: vscode.TextDocument): vscode.Hover | null {
        if (!this.isSupportedDocument(document)) {
            return null;
        }

        const fileName = document.fileName.split(/[/\\]/).pop() || 'this file';
        const markdown = new vscode.MarkdownString();
        markdown.isTrusted = true;
        markdown.supportHtml = true;

        markdown.appendMarkdown(`### No coverage data for \`${fileName}\` yet\n\n`);
        markdown.appendMarkdown(
            `File Coverage reads the report your test runner writes, and none of it mentions this file. ` +
                `Generate coverage once and the status bar, this hover and the gutter fill in automatically.\n\n`
        );

        markdown.appendMarkdown(
            `**Step 1 — run your tests with coverage** (detected: ${this.workspaceContext.frameworkLabel}):\n\n`
        );
        markdown.appendMarkdown(
            `\`\`\`bash\n${this.workspaceContext.suggestedCommand}\n\`\`\`\n\n`
        );

        markdown.appendMarkdown(
            `**Step 2 — return to this file.** If the numbers do not appear, run [🔄 Refresh Coverage](command:fileCoverage.refreshCoverage "Re-read the coverage reports").\n\n`
        );

        if (this.workspaceContext.reportsFound) {
            markdown.appendMarkdown(
                `A coverage report **was found**, but it has no entry for this file. That usually means the file is not ` +
                    `imported by any test, is excluded by your coverage configuration, or the report uses a path style ` +
                    `the extension could not match.\n\n`
            );
        } else {
            markdown.appendMarkdown(
                `**No coverage report was found** in this workspace. The extension looked for:\n\n`
            );
            for (const reportPath of this.workspaceContext.searchedReportPaths.slice(0, 5)) {
                markdown.appendMarkdown(`- \`${reportPath}\`\n`);
            }
            markdown.appendMarkdown(
                `\nAdjust \`fileCoverage.coverageFiles\` if your report lives somewhere else.\n\n`
            );
        }

        markdown.appendMarkdown(`---\n\n`);
        markdown.appendMarkdown(`**Actions:**\n`);
        markdown.appendMarkdown(
            `- [▶ Run Tests with Coverage](command:fileCoverage.runTests "Run the configured test command")
`
        );
        markdown.appendMarkdown(
            `- [🔄 Refresh Coverage](command:fileCoverage.refreshCoverage "Re-read the reports")
`
        );
        markdown.appendMarkdown(
            `- [⚙️ Coverage Settings](command:workbench.action.openSettings?%5B%22fileCoverage%22%5D "Open coverage settings")
`
        );
        markdown.appendMarkdown(
            `- [📄 Show Log](command:workbench.action.output.toggleOutput "Open the Output panel and pick 'File Coverage'")
`
        );

        return new vscode.Hover(markdown);
    }

    /** Mirrors the exclusions applied by CoverageManager so excluded files stay quiet. */
    private isSupportedDocument(document: vscode.TextDocument): boolean {
        const fileName = document.fileName;

        if (
            fileName.endsWith('.d.ts') ||
            fileName.includes('.test.') ||
            fileName.includes('.spec.') ||
            fileName.includes('node_modules')
        ) {
            return false;
        }

        const languageId = document.languageId;
        return (
            languageId === 'typescript' ||
            languageId === 'javascript' ||
            languageId === 'typescriptreact' ||
            languageId === 'javascriptreact'
        );
    }

    private getLineDetail(coverage: FileCoverage, lineNumber: number): LineDetail | null {
        if (!coverage.lines.details) {
            return null;
        }

        return coverage.lines.details.find(detail => detail.line === lineNumber) || null;
    }

    private createLineCoverageHover(
        lineDetail: LineDetail,
        coverage: FileCoverage,
        document: vscode.TextDocument,
        position: vscode.Position
    ): vscode.Hover {
        const markdown = new vscode.MarkdownString();
        markdown.isTrusted = true;
        markdown.supportHtml = true;

        // Line-specific information
        const status = lineDetail.covered ? '✅ Covered' : '❌ Uncovered';
        const statusColor = lineDetail.covered ? '#4caf50' : '#f44336';
        const executionCount = lineDetail.count;

        markdown.appendMarkdown(`### 📊 Line Coverage\n\n`);
        markdown.appendMarkdown(
            `**Line ${lineDetail.line}:** <span style="color: ${statusColor};">${status}</span>\n\n`
        );

        if (lineDetail.covered) {
            markdown.appendMarkdown(
                `**Execution Count:** ${executionCount} time${executionCount !== 1 ? 's' : ''}\n\n`
            );

            if (executionCount < 3) {
                markdown.appendMarkdown(
                    `⚠️ *Low execution count - consider adding more test cases*\n\n`
                );
            }
        } else {
            markdown.appendMarkdown(`❗ *This line is not covered by any tests*\n\n`);
        }

        // File-level summary
        this.appendFileSummary(markdown, coverage, document);

        // Quick actions
        this.appendQuickActions(markdown);

        const range = new vscode.Range(
            position.line,
            0,
            position.line,
            document.lineAt(position.line).text.length
        );
        return new vscode.Hover(markdown, range);
    }

    private createFileCoverageHover(
        coverage: FileCoverage,
        document: vscode.TextDocument
    ): vscode.Hover {
        const markdown = new vscode.MarkdownString();
        markdown.isTrusted = true;
        markdown.supportHtml = true;

        markdown.appendMarkdown(`### 📊 File Coverage Summary\n\n`);

        this.appendFileSummary(markdown, coverage, document);
        this.appendQuickActions(markdown);

        return new vscode.Hover(markdown);
    }

    private appendFileSummary(
        markdown: vscode.MarkdownString,
        coverage: FileCoverage,
        document: vscode.TextDocument
    ): void {
        const fileName = document.fileName.split(/[/\\]/).pop() || 'Unknown';
        const thresholds = this.configService.getThresholds();

        markdown.appendMarkdown(`**File:** \`${fileName}\`\n\n`);

        // Coverage metrics table
        markdown.appendMarkdown(`| Metric | Coverage | Status |\n`);
        markdown.appendMarkdown(`|--------|----------|--------|\n`);

        const metrics = [
            { name: 'Lines', data: coverage.lines },
            { name: 'Functions', data: coverage.functions },
            { name: 'Branches', data: coverage.branches },
            { name: 'Statements', data: coverage.statements },
        ];

        for (const metric of metrics) {
            const percentage = metric.data.percentage;
            const status = this.getStatusIcon(percentage, thresholds);
            const color = this.configService.getColorForPercentage(percentage);

            markdown.appendMarkdown(
                `| ${metric.name} | <span style="color: ${color};">${metric.data.covered}/${metric.data.total} (${percentage}%)</span> | ${status} |\n`
            );
        }

        markdown.appendMarkdown(`\n`);

        // Threshold information
        markdown.appendMarkdown(
            `**Thresholds:** Red < ${thresholds.red}% < Yellow < ${thresholds.yellow}% ≤ Green\n\n`
        );

        // Framework information
        if (this.coverageReport?.frameworkDetection) {
            const detection = this.coverageReport.frameworkDetection;
            markdown.appendMarkdown(
                `**Framework:** ${this.getFrameworkDisplayName(detection.testFramework)}\n`
            );
            markdown.appendMarkdown(
                `**Project Type:** ${this.getProjectTypeDisplayName(detection.projectType)}\n`
            );

            if (detection.confidence > 0) {
                markdown.appendMarkdown(`**Detection Confidence:** ${detection.confidence}%\n`);
            }

            markdown.appendMarkdown(`\n`);
        }
    }

    private appendQuickActions(markdown: vscode.MarkdownString): void {
        markdown.appendMarkdown(`---\n\n`);
        markdown.appendMarkdown(`**Quick Actions:**\n`);
        markdown.appendMarkdown(
            `- [🔄 Refresh Coverage](command:fileCoverage.refreshCoverage "Refresh coverage data")\n`
        );
        markdown.appendMarkdown(
            `- [⚡ Show Actions](command:fileCoverage.showQuickActions "Show all coverage actions")\n`
        );
        markdown.appendMarkdown(
            `- [⚙️ Settings](command:workbench.action.openSettings?%5B%22fileCoverage%22%5D "Open coverage settings")\n\n`
        );
    }

    private getStatusIcon(percentage: number, thresholds: { red: number; yellow: number }): string {
        if (percentage < thresholds.red) {
            return '🔴';
        } else if (percentage < thresholds.yellow) {
            return '🟡';
        } else {
            return '🟢';
        }
    }

    private getFrameworkDisplayName(framework: any): string {
        switch (framework) {
            case 'Jest':
                return 'Jest';
            case 'Vitest':
                return 'Vitest';
            case 'Karma':
                return 'Karma';
            case 'Jasmine':
                return 'Jasmine';
            case 'Mocha':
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

    private normalizePath(filePath: string): string {
        return filePath.replace(/\\/g, '/').toLowerCase();
    }

    public dispose(): void {
        this.coverageData.clear();
    }
}
