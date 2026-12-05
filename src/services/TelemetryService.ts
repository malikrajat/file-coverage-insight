import * as vscode from 'vscode';
import type { LoggingService } from './LoggingService';

// import { LoggingService } from './LoggingService';

interface TelemetryData {
    activationCount: number;
    parseErrorCount: number;
    frameworkDetections: Record<string, number>;
    lastActivation: string;
}

/**
 * Handles opt-in telemetry collection with strict privacy controls
 * Only collects minimal, anonymous usage data when explicitly enabled
 */
export class TelemetryService {
    private static instance: TelemetryService;
    private readonly context: vscode.ExtensionContext;
    private readonly logger: LoggingService;
    private telemetryData: TelemetryData;
    private isEnabled: boolean = false;

    private constructor(context: vscode.ExtensionContext, logger: LoggingService) {
        this.context = context;
        this.logger = logger;
        this.telemetryData = this.loadTelemetryData();
        this.updateEnabledState();

        // Listen for configuration changes
        vscode.workspace.onDidChangeConfiguration(e => {
            if (e.affectsConfiguration('fileCoverage.telemetryEnabled')) {
                this.updateEnabledState();
            }
        });
    }

    public static getInstance(
        context?: vscode.ExtensionContext,
        logger?: LoggingService
    ): TelemetryService {
        if (!TelemetryService.instance) {
            if (!context || !logger) {
                throw new Error('TelemetryService requires context and logger for initialization');
            }
            TelemetryService.instance = new TelemetryService(context, logger);
        } else {
            // Re-sync with the current configuration so that a setting change that
            // happened without a change event is picked up as well.
            TelemetryService.instance.updateEnabledState();
        }
        return TelemetryService.instance;
    }

    private updateEnabledState(): void {
        const config = vscode.workspace.getConfiguration('fileCoverage');
        const wasEnabled = this.isEnabled;
        this.isEnabled = config.get<boolean>('telemetryEnabled', false);

        if (this.isEnabled && !wasEnabled) {
            this.logger.info('Telemetry enabled - collecting minimal anonymous usage data');
        } else if (!this.isEnabled && wasEnabled) {
            this.logger.info('Telemetry disabled - no data will be collected');
        }
    }

    private loadTelemetryData(): TelemetryData {
        const defaultData: TelemetryData = {
            activationCount: 0,
            parseErrorCount: 0,
            frameworkDetections: {},
            lastActivation: new Date().toISOString(),
        };

        try {
            const stored = this.context.globalState.get<TelemetryData>('telemetryData');
            return stored ? { ...defaultData, ...stored } : defaultData;
        } catch (error) {
            this.logger.error('Failed to load telemetry data', error);
            return defaultData;
        }
    }

    private async saveTelemetryData(): Promise<void> {
        if (!this.isEnabled) {
            return;
        }

        try {
            await this.context.globalState.update('telemetryData', this.telemetryData);
        } catch (error) {
            this.logger.error('Failed to save telemetry data', error);
        }
    }

    /**
     * Record extension activation
     */
    public async recordActivation(): Promise<void> {
        if (!this.isEnabled) {
            return;
        }

        try {
            this.telemetryData.activationCount++;
            this.telemetryData.lastActivation = new Date().toISOString();
            await this.saveTelemetryData();

            this.logger.debug(
                `Telemetry: Activation recorded (count: ${this.telemetryData.activationCount})`
            );
        } catch (error) {
            this.logger.error('Failed to record activation', error);
        }
    }

    /**
     * Record a parsing error (no sensitive data)
     */
    public async recordParseError(errorType: string): Promise<void> {
        if (!this.isEnabled) {
            return;
        }

        try {
            this.telemetryData.parseErrorCount++;
            await this.saveTelemetryData();

            this.logger.debug(
                `Telemetry: Parse error recorded (type: ${errorType}, total: ${this.telemetryData.parseErrorCount})`
            );
        } catch (error) {
            this.logger.error('Failed to record parse error', error);
        }
    }

    /**
     * Record framework detection (anonymous)
     */
    public async recordFrameworkDetection(framework: string): Promise<void> {
        if (!this.isEnabled) {
            return;
        }

        try {
            this.telemetryData.frameworkDetections[framework] =
                (this.telemetryData.frameworkDetections[framework] || 0) + 1;
            await this.saveTelemetryData();

            this.logger.debug(`Telemetry: Framework detection recorded (${framework})`);
        } catch (error) {
            this.logger.error('Failed to record framework detection', error);
        }
    }

    /**
     * Get current telemetry summary (for user transparency)
     */
    public getTelemetrySummary(): TelemetryData | null {
        if (!this.isEnabled) {
            return null;
        }

        return { ...this.telemetryData };
    }

    /**
     * Clear all telemetry data
     */
    public async clearTelemetryData(): Promise<void> {
        try {
            await this.context.globalState.update('telemetryData', undefined);
            this.telemetryData = this.loadTelemetryData();
            this.logger.info('Telemetry data cleared');
        } catch (error) {
            this.logger.error('Failed to clear telemetry data', error);
        }
    }

    /**
     * Check if telemetry is enabled
     */
    public isEnabledState(): boolean {
        return this.isEnabled;
    }

    /**
     * Show telemetry information to user
     */
    public async showTelemetryInfo(): Promise<void> {
        const summary = this.getTelemetrySummary();

        if (!summary) {
            vscode.window
                .showInformationMessage(
                    'Telemetry is disabled. No data is being collected.',
                    'Enable Telemetry',
                    'Privacy Policy'
                )
                .then(selection => {
                    if (selection === 'Enable Telemetry') {
                        vscode.commands.executeCommand(
                            'workbench.action.openSettings',
                            'fileCoverage.telemetryEnabled'
                        );
                    } else if (selection === 'Privacy Policy') {
                        vscode.env.openExternal(
                            vscode.Uri.parse(
                                'https://github.com/your-username/vscode-file-coverage#privacy-policy'
                            )
                        );
                    }
                });
            return;
        }

        const message = `Telemetry Summary:
• Activations: ${summary.activationCount}
• Parse Errors: ${summary.parseErrorCount}
• Frameworks Detected: ${Object.keys(summary.frameworkDetections).length}
• Last Activation: ${new Date(summary.lastActivation).toLocaleDateString()}

Only anonymous usage statistics are collected.`;

        vscode.window
            .showInformationMessage(message, 'Disable Telemetry', 'Clear Data', 'Privacy Policy')
            .then(selection => {
                if (selection === 'Disable Telemetry') {
                    vscode.commands.executeCommand(
                        'workbench.action.openSettings',
                        'fileCoverage.telemetryEnabled'
                    );
                } else if (selection === 'Clear Data') {
                    this.clearTelemetryData();
                } else if (selection === 'Privacy Policy') {
                    vscode.env.openExternal(
                        vscode.Uri.parse(
                            'https://github.com/your-username/vscode-file-coverage#privacy-policy'
                        )
                    );
                }
            });
    }
}
