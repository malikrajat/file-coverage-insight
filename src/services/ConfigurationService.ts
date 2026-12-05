import * as vscode from 'vscode';
import { type CoverageConfig, CoverageMetric, type CoverageThresholds } from '../types/Coverage';

export class ConfigurationService {
    private static readonly EXTENSION_ID = 'fileCoverage';
    private config: vscode.WorkspaceConfiguration;

    constructor() {
        this.config = vscode.workspace.getConfiguration(ConfigurationService.EXTENSION_ID);
    }

    public refresh(): void {
        this.config = vscode.workspace.getConfiguration(ConfigurationService.EXTENSION_ID);
    }

    public getCoverageFiles(): string[] {
        return this.config.get<string[]>('coverageFiles', [
            'coverage/coverage-final.json',
            'coverage/coverage-summary.json',
            'coverage/lcov.info',
            'coverage/v8-final.json',
        ]);
    }

    public getPreferredMetric(): CoverageMetric {
        return this.config.get<CoverageMetric>('preferredMetric', CoverageMetric.Lines);
    }

    public getThresholds(): CoverageThresholds {
        return this.config.get<CoverageThresholds>('thresholds', {
            red: 50,
            yellow: 80,
        });
    }

    public getRefreshOnSave(): boolean {
        return this.config.get<boolean>('refreshOnSave', true);
    }

    public getShowInStatusBar(): boolean {
        return this.config.get<boolean>('showInStatusBar', true);
    }

    public getRunTestsCommand(): string {
        return this.config.get<string>('runTestsCommand', '');
    }

    public getGutterDecorations(): boolean {
        return this.config.get<boolean>('gutterDecorations', false);
    }

    public getAutoDetectFramework(): boolean {
        return this.config.get<boolean>('autoDetectFramework', true);
    }

    public getEnableFileCoverage(): boolean {
        return this.config.get<boolean>('enableFileCoverage', false);
    }

    public getCoverageOnFileOpen(): boolean {
        return this.config.get<boolean>('coverageOnFileOpen', true);
    }

    public getCoverageOnFileChange(): boolean {
        return this.config.get<boolean>('coverageOnFileChange', true);
    }

    public getExcludePatterns(): string[] {
        return this.config.get<string[]>('excludePatterns', [
            '**/*.d.ts',
            '**/node_modules/**',
            '**/*.test.*',
            '**/*.spec.*',
        ]);
    }

    public getDisableRealTimeForAngular(): boolean {
        return this.config.get<boolean>('disableRealTimeForAngular', true);
    }

    public getConfiguration(): CoverageConfig {
        return {
            coverageFiles: this.getCoverageFiles(),
            preferredMetric: this.getPreferredMetric(),
            thresholds: this.getThresholds(),
            refreshOnSave: this.getRefreshOnSave(),
            showInStatusBar: this.getShowInStatusBar(),
            runTestsCommand: this.getRunTestsCommand(),
            gutterDecorations: this.getGutterDecorations(),
            autoDetectFramework: this.getAutoDetectFramework(),
        };
    }

    public async updateConfiguration(config: Partial<CoverageConfig>): Promise<void> {
        const updates: Thenable<void>[] = [];

        if (config.coverageFiles !== undefined) {
            updates.push(
                this.config.update(
                    'coverageFiles',
                    config.coverageFiles,
                    vscode.ConfigurationTarget.Workspace
                )
            );
        }

        if (config.preferredMetric !== undefined) {
            updates.push(
                this.config.update(
                    'preferredMetric',
                    config.preferredMetric,
                    vscode.ConfigurationTarget.Workspace
                )
            );
        }

        if (config.thresholds !== undefined) {
            updates.push(
                this.config.update(
                    'thresholds',
                    config.thresholds,
                    vscode.ConfigurationTarget.Workspace
                )
            );
        }

        if (config.refreshOnSave !== undefined) {
            updates.push(
                this.config.update(
                    'refreshOnSave',
                    config.refreshOnSave,
                    vscode.ConfigurationTarget.Workspace
                )
            );
        }

        if (config.showInStatusBar !== undefined) {
            updates.push(
                this.config.update(
                    'showInStatusBar',
                    config.showInStatusBar,
                    vscode.ConfigurationTarget.Workspace
                )
            );
        }

        if (config.runTestsCommand !== undefined) {
            updates.push(
                this.config.update(
                    'runTestsCommand',
                    config.runTestsCommand,
                    vscode.ConfigurationTarget.Workspace
                )
            );
        }

        if (config.gutterDecorations !== undefined) {
            updates.push(
                this.config.update(
                    'gutterDecorations',
                    config.gutterDecorations,
                    vscode.ConfigurationTarget.Workspace
                )
            );
        }

        if (config.autoDetectFramework !== undefined) {
            updates.push(
                this.config.update(
                    'autoDetectFramework',
                    config.autoDetectFramework,
                    vscode.ConfigurationTarget.Workspace
                )
            );
        }

        await Promise.all(updates);
        this.refresh();
    }

    public getColorForPercentage(percentage: number): string {
        const thresholds = this.getThresholds();

        if (percentage < thresholds.red) {
            return '#f44336'; // Red
        } else if (percentage < thresholds.yellow) {
            return '#ff9800'; // Yellow/Orange
        } else {
            return '#4caf50'; // Green
        }
    }

    public getIconForPercentage(percentage: number): string {
        const thresholds = this.getThresholds();

        if (percentage < thresholds.red) {
            return '$(error)';
        } else if (percentage < thresholds.yellow) {
            return '$(warning)';
        } else {
            return '$(check)';
        }
    }
}
