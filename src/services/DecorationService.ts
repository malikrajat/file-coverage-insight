import * as vscode from 'vscode';
import type { EditorCoverageInfo, FileCoverage } from '../types/Coverage';
import type { ConfigurationService } from './ConfigurationService';
import type { LoggingService } from './LoggingService';

export class DecorationService implements vscode.Disposable {
    private uncoveredLineDecoration!: vscode.TextEditorDecorationType;
    private partiallyUncoveredLineDecoration!: vscode.TextEditorDecorationType;
    private editorDecorations = new Map<string, EditorCoverageInfo>();
    private debounceTimer?: NodeJS.Timeout;
    private readonly MAX_UNCOVERED_LINES = 500;
    private readonly DEBOUNCE_MS = 250;
    private iconFolder?: vscode.Uri;
    private readonly availableIcons = new Set<string>();

    constructor(
        private configService: ConfigurationService,
        private loggingService?: LoggingService
    ) {
        this.createDecorationTypes();
    }

    /**
     * Prepare real gutter icon files.
     * VS Code ignores data: URIs for `gutterIconPath`, so the SVGs are written into
     * the extension's storage folder and the decoration types are rebuilt with them.
     */
    public async initialize(context: vscode.ExtensionContext): Promise<void> {
        try {
            const folder = vscode.Uri.joinPath(context.globalStorageUri, 'gutter-icons');
            await vscode.workspace.fs.createDirectory(folder);
            this.iconFolder = folder;

            await this.writeGutterIcon('uncovered', '#ff0000');
            await this.writeGutterIcon('partial', '#ffa500');

            // Rebuild the decoration types now that the icon files exist
            this.uncoveredLineDecoration.dispose();
            this.partiallyUncoveredLineDecoration.dispose();
            this.createDecorationTypes();
        } catch (error) {
            this.loggingService?.warn(
                'Gutter icons unavailable, using background highlighting only',
                error
            );
        }
    }

    private async writeGutterIcon(name: string, color: string): Promise<void> {
        if (!this.iconFolder) {
            return;
        }

        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">
            <circle cx="8" cy="8" r="6" fill="${color}" opacity="0.85"/>
            <text x="8" y="12" text-anchor="middle" fill="white" font-size="10" font-weight="bold">!</text>
        </svg>`;

        const iconUri = vscode.Uri.joinPath(this.iconFolder, `${name}.svg`);
        await vscode.workspace.fs.writeFile(iconUri, Buffer.from(svg, 'utf8'));
        this.availableIcons.add(name);
    }

    private createDecorationTypes(): void {
        this.uncoveredLineDecoration = vscode.window.createTextEditorDecorationType({
            backgroundColor: 'rgba(255, 0, 0, 0.1)',
            border: '3px solid #ff0000',
            overviewRulerColor: '#ff0000',
            overviewRulerLane: vscode.OverviewRulerLane.Left,
            isWholeLine: true,
            gutterIconPath: this.getGutterIconPath('uncovered'),
        });

        this.partiallyUncoveredLineDecoration = vscode.window.createTextEditorDecorationType({
            backgroundColor: 'rgba(255, 165, 0, 0.1)',
            border: '3px solid #ffa500',
            overviewRulerColor: '#ffa500',
            overviewRulerLane: vscode.OverviewRulerLane.Left,
            isWholeLine: true,
            gutterIconPath: this.getGutterIconPath('partial'),
        });
    }

    private getGutterIconPath(name: string): vscode.Uri | undefined {
        if (!this.iconFolder || !this.availableIcons.has(name)) {
            return undefined;
        }
        return vscode.Uri.joinPath(this.iconFolder, `${name}.svg`);
    }

    public updateDecorations(
        editor: vscode.TextEditor,
        coverage: FileCoverage,
        testsPassed?: boolean
    ): void {
        if (!this.configService.getGutterDecorations()) {
            this.clearDecorations(editor);
            return;
        }

        // Debounce updates for performance
        if (this.debounceTimer) {
            clearTimeout(this.debounceTimer);
        }

        this.debounceTimer = setTimeout(() => {
            this.applyDecorations(editor, coverage, testsPassed);
        }, this.DEBOUNCE_MS);
    }

    private applyDecorations(
        editor: vscode.TextEditor,
        coverage: FileCoverage,
        _testsPassed?: boolean
    ): void {
        try {
            const uncoveredRanges: vscode.Range[] = [];
            const partiallyUncoveredRanges: vscode.Range[] = [];

            if (coverage.lines.details) {
                const uncoveredLines = coverage.lines.details
                    .filter(detail => !detail.covered)
                    .slice(0, this.MAX_UNCOVERED_LINES); // Performance limit

                const partiallyUncoveredLines = coverage.lines.details
                    .filter(detail => detail.covered && detail.count > 0 && detail.count < 3)
                    .slice(0, this.MAX_UNCOVERED_LINES);

                // Create ranges for uncovered lines
                for (const lineDetail of uncoveredLines) {
                    const lineIndex = lineDetail.line - 1; // VS Code uses 0-based indexing
                    if (lineIndex >= 0 && lineIndex < editor.document.lineCount) {
                        const range = new vscode.Range(lineIndex, 0, lineIndex, 0);
                        uncoveredRanges.push(range);
                    }
                }

                // Create ranges for partially covered lines
                for (const lineDetail of partiallyUncoveredLines) {
                    const lineIndex = lineDetail.line - 1;
                    if (lineIndex >= 0 && lineIndex < editor.document.lineCount) {
                        const range = new vscode.Range(lineIndex, 0, lineIndex, 0);
                        partiallyUncoveredRanges.push(range);
                    }
                }
            }

            // Apply decorations
            editor.setDecorations(this.uncoveredLineDecoration, uncoveredRanges);
            editor.setDecorations(this.partiallyUncoveredLineDecoration, partiallyUncoveredRanges);

            // Store decoration info for cleanup
            const editorKey = editor.document.uri.toString();
            this.editorDecorations.set(editorKey, {
                editor,
                coverage,
                decorations: [this.uncoveredLineDecoration, this.partiallyUncoveredLineDecoration],
                lastUpdate: Date.now(),
            });

            this.loggingService?.info(
                `Applied decorations: ${uncoveredRanges.length} uncovered, ${partiallyUncoveredRanges.length} partial`
            );
        } catch (error) {
            this.loggingService?.error('Failed to apply decorations', error);
        }
    }

    public clearDecorations(editor: vscode.TextEditor): void {
        editor.setDecorations(this.uncoveredLineDecoration, []);
        editor.setDecorations(this.partiallyUncoveredLineDecoration, []);

        const editorKey = editor.document.uri.toString();
        this.editorDecorations.delete(editorKey);
    }

    public clearAllDecorations(): void {
        for (const [, info] of this.editorDecorations) {
            this.clearDecorations(info.editor);
        }
        this.editorDecorations.clear();
    }

    public refreshDecorations(): void {
        if (!this.configService.getGutterDecorations()) {
            this.clearAllDecorations();
            return;
        }

        // Refresh all active decorations
        for (const [, info] of this.editorDecorations) {
            if (info.editor && !info.editor.document.isClosed) {
                this.applyDecorations(info.editor, info.coverage);
            }
        }
    }

    public getDecorationStats(): { totalDecorations: number; activeEditors: number } {
        return {
            totalDecorations: this.editorDecorations.size,
            activeEditors: Array.from(this.editorDecorations.values()).filter(
                info => info.editor && !info.editor.document.isClosed
            ).length,
        };
    }

    public dispose(): void {
        if (this.debounceTimer) {
            clearTimeout(this.debounceTimer);
        }

        this.clearAllDecorations();
        this.uncoveredLineDecoration.dispose();
        this.partiallyUncoveredLineDecoration.dispose();
    }
}
