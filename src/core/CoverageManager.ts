import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { ConfigurationService } from '../services/ConfigurationService';
import { CoverageHoverProvider } from '../services/CoverageHoverProvider';
import { CoverageProvider } from '../services/CoverageProvider';
import { DecorationService } from '../services/DecorationService';
import { EditorTitleService } from '../services/EditorTitleService';
import type { ErrorHandlingService } from '../services/ErrorHandlingService';
import { FrameworkDetectionService } from '../services/FrameworkDetectionService';
import type { LoggingService } from '../services/LoggingService';
import { PerformanceCacheService } from '../services/PerformanceCacheService';
import { QuickActionService } from '../services/QuickActionService';
import { RealTimeCoverageExecutor } from '../services/RealTimeCoverageExecutor';
import { type MissingCoverageContext, StatusBarService } from '../services/StatusBarService';
import type { TelemetryService } from '../services/TelemetryService';
import type { WorkspaceTrustService } from '../services/WorkspaceTrustService';
import { type FileCoverage, ProjectType, TestFramework } from '../types/Coverage';

export interface CoverageManagerServices {
    loggingService: LoggingService;
    telemetryService: TelemetryService;
    workspaceTrustService: WorkspaceTrustService;
    errorHandlingService: ErrorHandlingService;
}

export class CoverageManager implements vscode.Disposable {
    private coverageProvider: CoverageProvider;
    private statusBarService: StatusBarService;
    private configurationService: ConfigurationService;
    private decorationService: DecorationService;
    private editorTitleService: EditorTitleService;
    private quickActionService: QuickActionService;
    private hoverProvider: CoverageHoverProvider;
    private performanceCache: PerformanceCacheService;
    private realTimeCoverageExecutor?: RealTimeCoverageExecutor;
    private disposables: vscode.Disposable[] = [];

    // New services
    private loggingService: LoggingService;
    private telemetryService: TelemetryService;
    private workspaceTrustService: WorkspaceTrustService;
    private errorHandlingService: ErrorHandlingService;

    constructor(context: vscode.ExtensionContext, services: CoverageManagerServices) {
        // Store services
        this.loggingService = services.loggingService;
        this.telemetryService = services.telemetryService;
        this.workspaceTrustService = services.workspaceTrustService;
        this.errorHandlingService = services.errorHandlingService;

        // Initialize existing services with error handling
        this.configurationService = new ConfigurationService();
        this.performanceCache = new PerformanceCacheService(this.loggingService);
        this.statusBarService = new StatusBarService(context, this.configurationService);
        this.coverageProvider = new CoverageProvider(
            this.configurationService,
            this.loggingService
        );
        this.decorationService = new DecorationService(
            this.configurationService,
            this.loggingService
        );
        // Optional: real gutter icons require files on disk, never blocks activation
        void this.decorationService.initialize(context);
        this.editorTitleService = new EditorTitleService(
            this.configurationService,
            this.loggingService
        );
        this.quickActionService = new QuickActionService(
            this.configurationService,
            this.loggingService
        );
        this.hoverProvider = new CoverageHoverProvider(
            this.configurationService,
            this.loggingService
        );

        // Initialize real-time coverage executor if enabled
        if (this.configurationService.getEnableFileCoverage()) {
            try {
                // Check if this is an Angular project and real-time is disabled for Angular
                const isAngularProject = this.isAngularProject();
                if (isAngularProject && this.configurationService.getDisableRealTimeForAngular()) {
                    this.loggingService.info(
                        'Angular project detected - real-time coverage disabled by configuration. Using existing coverage files only.'
                    );
                } else {
                    const frameworkDetection = new FrameworkDetectionService(this.loggingService);
                    this.realTimeCoverageExecutor = new RealTimeCoverageExecutor(
                        this.loggingService,
                        this.configurationService,
                        frameworkDetection
                    );
                    this.loggingService.info('Real-time coverage executor initialized');
                }
            } catch (error) {
                this.loggingService.error(
                    'Failed to initialize real-time coverage executor',
                    error
                );
                // Continue without real-time coverage - fallback to existing file reading
            }
        }

        this.loggingService.info('CoverageManager initialized successfully');

        this.setupEventListeners();
        this.registerProviders(context);
    }

    private setupEventListeners(): void {
        // Debounced update function so that typing does not re-read coverage files
        // on every keystroke.
        const debouncedUpdate = this.performanceCache.debounce(
            async (document: vscode.TextDocument) => {
                await this.updateCoverageForDocument(document);
            }
        );

        // Listen for active editor changes - execute coverage on file open
        const onDidChangeActiveTextEditor = vscode.window.onDidChangeActiveTextEditor(
            async editor => {
                try {
                    if (editor && this.shouldProcessDocument(editor.document)) {
                        if (
                            this.configurationService.getEnableFileCoverage() &&
                            this.configurationService.getCoverageOnFileOpen() &&
                            this.realTimeCoverageExecutor
                        ) {
                            this.loggingService.info(
                                `File opened: ${editor.document.fileName} - executing real-time coverage`
                            );
                            await this.executeRealTimeCoverage(editor.document, 'open');
                        } else {
                            // Fallback to existing coverage file reading
                            await this.updateCoverageForDocument(editor.document);
                        }
                    }
                } catch (error) {
                    this.loggingService.error('Error in onDidChangeActiveTextEditor', error);
                }
            }
        );

        // Listen for document opens - execute coverage on file open
        const onDidOpenTextDocument = vscode.workspace.onDidOpenTextDocument(async document => {
            try {
                if (this.shouldProcessDocument(document)) {
                    if (
                        this.configurationService.getEnableFileCoverage() &&
                        this.configurationService.getCoverageOnFileOpen() &&
                        this.realTimeCoverageExecutor
                    ) {
                        this.loggingService.info(
                            `Document opened: ${document.fileName} - executing real-time coverage`
                        );
                        await this.executeRealTimeCoverage(document, 'open');
                    } else {
                        // Fallback to existing coverage file reading
                        await this.updateCoverageForDocument(document);
                    }
                }
            } catch (error) {
                this.loggingService.error('Error in onDidOpenTextDocument', error);
            }
        });

        // Listen for file saves - execute coverage on file change
        const onDidSaveTextDocument = vscode.workspace.onDidSaveTextDocument(async document => {
            try {
                if (this.shouldProcessDocument(document)) {
                    if (
                        this.configurationService.getEnableFileCoverage() &&
                        this.configurationService.getCoverageOnFileChange() &&
                        this.realTimeCoverageExecutor
                    ) {
                        this.loggingService.info(
                            `Document saved: ${document.fileName} - executing real-time coverage`
                        );
                        await this.executeRealTimeCoverage(document, 'change');
                    } else if (this.configurationService.getRefreshOnSave()) {
                        // Fallback to existing coverage refresh
                        await this.refreshCoverage();
                    }
                }
            } catch (error) {
                this.loggingService.error('Error in onDidSaveTextDocument', error);
            }
        });

        // Listen for document changes with debounce
        const onDidChangeTextDocument = vscode.workspace.onDidChangeTextDocument(event => {
            try {
                if (
                    !this.shouldProcessDocument(event.document) ||
                    !this.configurationService.getCoverageOnFileChange()
                ) {
                    return;
                }

                if (
                    this.configurationService.getEnableFileCoverage() &&
                    this.realTimeCoverageExecutor
                ) {
                    // Real-time coverage executor has its own debouncing
                    this.executeRealTimeCoverage(event.document, 'change').catch(error => {
                        this.loggingService.error('Error in real-time coverage execution', error);
                    });
                } else {
                    // Keep the displayed coverage in sync without running tests
                    debouncedUpdate(event.document);
                }
            } catch (error) {
                this.loggingService.error('Error in onDidChangeTextDocument', error);
            }
        });

        // Listen for configuration changes
        const onDidChangeConfiguration = vscode.workspace.onDidChangeConfiguration(event => {
            if (event.affectsConfiguration('fileCoverage')) {
                this.loggingService.info('Configuration changed, refreshing');
                this.errorHandlingService.safeExecuteSync(
                    () => {
                        this.configurationService.refresh();
                        this.decorationService.refreshDecorations();
                        if (vscode.window.activeTextEditor) {
                            this.updateCoverageForDocument(vscode.window.activeTextEditor.document);
                        }
                    },
                    { operation: 'configuration change handling' }
                );
            }
        });

        this.disposables.push(
            onDidChangeActiveTextEditor,
            onDidOpenTextDocument,
            onDidSaveTextDocument,
            onDidChangeTextDocument,
            onDidChangeConfiguration
        );
    }

    private registerProviders(context: vscode.ExtensionContext): void {
        // Register hover provider
        const hoverProvider = vscode.languages.registerHoverProvider(
            ['typescript', 'javascript', 'typescriptreact', 'javascriptreact'],
            this.hoverProvider
        );

        context.subscriptions.push(hoverProvider);
        this.disposables.push(hoverProvider);
    }

    public async refreshCoverage(): Promise<void> {
        await this.errorHandlingService.safeExecute(
            async () => {
                this.loggingService.info('Refreshing coverage data...');

                // Clear cache before refresh
                this.performanceCache.invalidateCache();

                await this.coverageProvider.refreshCoverage();

                // Update cache with new data
                const coverageReport = await this.coverageProvider.getCoverageReport();
                if (coverageReport) {
                    this.performanceCache.setCoverageData(coverageReport.files);
                }

                if (vscode.window.activeTextEditor) {
                    await this.updateCoverageForDocument(vscode.window.activeTextEditor.document);
                }

                // Optimize cache after refresh
                this.performanceCache.optimizeCache();

                this.loggingService.info('Coverage refresh completed');
            },
            { operation: 'refresh coverage' }
        );
    }

    public toggleCoverage(): void {
        const showInStatusBar = this.configurationService.getShowInStatusBar();
        this.configurationService.updateConfiguration({
            showInStatusBar: !showInStatusBar,
        });

        if (showInStatusBar) {
            this.statusBarService.hide();
            vscode.window.showInformationMessage('Coverage display disabled');
        } else {
            if (vscode.window.activeTextEditor) {
                this.updateCoverageForDocument(vscode.window.activeTextEditor.document);
            }
            vscode.window.showInformationMessage('Coverage display enabled');
        }
    }

    public async runTestsWithCoverage(): Promise<void> {
        // Check workspace trust before running tests
        const canExecute =
            await this.workspaceTrustService.validateTrustForCommand('run tests with coverage');
        if (!canExecute) {
            return;
        }

        await this.errorHandlingService.safeExecute(
            () => this.quickActionService.showQuickActions(),
            { operation: 'run tests with coverage' }
        );
    }

    public async showQuickActions(): Promise<void> {
        const editor = vscode.window.activeTextEditor;
        let coverage: FileCoverage | undefined;

        if (editor && this.shouldProcessDocument(editor.document)) {
            coverage =
                this.performanceCache.getCachedCoverage(editor.document.uri.fsPath) || undefined;
        }

        await this.quickActionService.showQuickActions(coverage);
    }

    /**
     * Explains why a file has no coverage and what to run, opened by clicking the
     * "No Coverage" status bar item.
     */
    public async showNoCoverageHelp(): Promise<void> {
        const editor = vscode.window.activeTextEditor;
        const fileName = editor ? path.basename(editor.document.fileName) : 'the current file';
        const missingCoverage = this.buildMissingCoverageContext();
        const frameworkLabel = this.getDetectedFrameworkLabel();

        const lines = [
            `No coverage data for ${fileName} yet.`,
            '',
            missingCoverage.hasReports
                ? 'A coverage report exists, but it has no entry for this file. Run your tests again to regenerate it:'
                : 'No coverage report was found in this workspace. Generate one first:',
            '',
            `    ${missingCoverage.suggestedCommand}`,
            '',
            `Detected test framework: ${frameworkLabel}`,
        ];

        if (!missingCoverage.hasReports && missingCoverage.searchedPaths.length > 0) {
            lines.push('', `Looked for: ${missingCoverage.searchedPaths.slice(0, 3).join(', ')}`);
        }

        const action = await vscode.window.showInformationMessage(
            lines.join('\n'),
            { modal: true },
            'Run Tests with Coverage',
            'Refresh Coverage',
            'Open Settings',
            'Show Log'
        );

        if (action === 'Run Tests with Coverage') {
            await vscode.commands.executeCommand('fileCoverage.runTests');
        } else if (action === 'Refresh Coverage') {
            await vscode.commands.executeCommand('fileCoverage.refreshCoverage');
        } else if (action === 'Open Settings') {
            await vscode.commands.executeCommand('workbench.action.openSettings', 'fileCoverage');
        } else if (action === 'Show Log') {
            await vscode.commands.executeCommand('workbench.action.output.toggleOutput');
        }
    }

    /** Why a file has no coverage, plus the command that would produce it. */
    private buildMissingCoverageContext(): MissingCoverageContext {
        const discovery = this.coverageProvider.getLastDiscovery();
        const detection = this.coverageProvider.getLastFrameworkDetection();
        const frameworkService = this.coverageProvider.getFrameworkDetection();

        return {
            hasReports: discovery.foundReportPaths.length > 0,
            searchedPaths: discovery.searchedReportPaths,
            suggestedCommand: frameworkService.getSuggestedCoverageCommand(
                detection?.testFramework ?? TestFramework.Unknown,
                detection?.projectType ?? ProjectType.Unknown
            ),
        };
    }

    private getDetectedFrameworkLabel(): string {
        const detection = this.coverageProvider.getLastFrameworkDetection();
        if (!detection) {
            return 'not detected';
        }

        return this.coverageProvider
            .getFrameworkDetection()
            .getFrameworkDisplayName(detection.testFramework);
    }

    public async showFrameworkInfo(): Promise<void> {
        const coverageReport = this.coverageProvider.getCoverageReport();

        if (!coverageReport?.frameworkDetection) {
            vscode.window.showInformationMessage(
                'No framework detection information available. Run coverage first.'
            );
            return;
        }

        const detection = coverageReport.frameworkDetection;
        const frameworkService = this.coverageProvider.getFrameworkDetection();

        const message = [
            `Framework Detection Results:`,
            ``,
            `🧪 Test Framework: ${frameworkService.getFrameworkDisplayName(detection.testFramework)}`,
            `📦 Project Type: ${frameworkService.getProjectTypeDisplayName(detection.projectType)}`,
            `🎯 Confidence: ${detection.confidence}%`,
            `📄 Detected from: ${detection.detectedFrom.join(', ')}`,
            ``,
            `Last updated: ${coverageReport.timestamp.toLocaleString()}`,
        ].join('\n');

        const action = await vscode.window.showInformationMessage(
            message,
            { modal: true },
            'Refresh Detection',
            'Open Settings'
        );

        if (action === 'Refresh Detection') {
            await this.refreshCoverage();
        } else if (action === 'Open Settings') {
            await vscode.commands.executeCommand('workbench.action.openSettings', 'fileCoverage');
        }
    }

    private async executeRealTimeCoverage(
        document: vscode.TextDocument,
        trigger: 'open' | 'change'
    ): Promise<void> {
        if (!this.realTimeCoverageExecutor) {
            this.loggingService.warn(
                'Real-time coverage executor not available, falling back to existing coverage'
            );
            await this.updateCoverageForDocument(document);
            return;
        }

        await this.errorHandlingService.safeExecute(
            async () => {
                this.loggingService.info(
                    `Executing real-time coverage for ${document.fileName} (${trigger})`
                );

                // Show loading indicator
                this.statusBarService.showLoading(
                    `Running coverage for ${path.basename(document.fileName)}...`
                );

                try {
                    // Execute coverage for the specific file
                    const result = await this.realTimeCoverageExecutor!.executeCoverageForFile(
                        document.uri.fsPath,
                        trigger
                    );

                    if (result.success && result.coverage) {
                        // Update UI with coverage data
                        await this.updateCoverageDisplay(
                            document,
                            result.coverage,
                            result.testsPassed
                        );

                        // Cache the result
                        this.performanceCache.setCachedCoverage(
                            document.uri.fsPath,
                            result.coverage
                        );

                        this.loggingService.info(
                            `Real-time coverage completed for ${document.fileName}: ${result.coverage.lines.percentage}% (Tests: ${result.testsPassed ? 'PASSED' : 'FAILED'}) in ${result.executionTime}ms`
                        );
                    } else {
                        // Check if this is a skippable error (like .d.ts files)
                        if (
                            result.error?.includes('Cannot run coverage on') ||
                            result.error?.includes('No suitable test framework')
                        ) {
                            this.loggingService.debug(
                                `Skipping real-time coverage for ${document.fileName}: ${result.error}`
                            );
                        } else {
                            this.loggingService.warn(
                                `Real-time coverage failed for ${document.fileName}: ${result.error}`
                            );
                        }

                        // Always fallback to existing coverage
                        await this.updateCoverageForDocument(document);
                    }
                } catch (error) {
                    this.loggingService.error(
                        'Real-time coverage execution failed, falling back to existing coverage',
                        error
                    );
                    await this.updateCoverageForDocument(document);
                }
            },
            {
                operation: `execute real-time coverage for file (${trigger})`,
                filePath: document.fileName,
            }
        );
    }

    private async updateCoverageDisplay(
        document: vscode.TextDocument,
        coverage: FileCoverage,
        testsPassed: boolean
    ): Promise<void> {
        const editor = vscode.window.activeTextEditor;
        const coverageReport = this.coverageProvider.getCoverageReport();

        // Update status bar with test status indicator
        const statusText = testsPassed ? '✅' : '❌';
        this.statusBarService.updateCoverage(
            coverage,
            `${statusText} ${path.basename(document.fileName)}`,
            coverageReport || undefined
        );

        // Update decorations with test status colors
        if (editor && editor.document === document) {
            this.decorationService.updateDecorations(editor, coverage, testsPassed);
            this.editorTitleService.updateEditorTitle(editor, coverage);
        }

        // Update hover provider
        this.hoverProvider.updateCoverageData(document.uri.fsPath, coverage);
        if (coverageReport) {
            this.hoverProvider.updateCoverageReport(coverageReport);
        }
    }

    private shouldProcessDocument(document: vscode.TextDocument): boolean {
        const supportedLanguages = [
            'typescript',
            'javascript',
            'typescriptreact',
            'javascriptreact',
        ];
        const isSupported =
            supportedLanguages.includes(document.languageId) && document.uri.scheme === 'file';

        if (!isSupported) {
            return false;
        }

        // Filter out files that shouldn't have coverage
        const filePath = document.uri.fsPath;
        const fileName = document.fileName;

        // Skip files outside workspace
        const workspaceFolder = vscode.workspace.getWorkspaceFolder(document.uri);
        if (!workspaceFolder) {
            this.loggingService.debug(`Skipping file outside workspace: ${fileName}`);
            return false;
        }

        // Check exclude patterns with better matching
        const excludePatterns = this.configurationService.getExcludePatterns();
        const relativePath = vscode.workspace.asRelativePath(document.uri);

        // First, check simple exclusions
        if (fileName.endsWith('.d.ts')) {
            this.loggingService.debug(`Skipping TypeScript declaration file: ${fileName}`);
            return false;
        }

        if (fileName.includes('.test.') || fileName.includes('.spec.')) {
            this.loggingService.debug(`Skipping test file: ${fileName}`);
            return false;
        }

        if (filePath.includes('node_modules')) {
            this.loggingService.debug(`Skipping node_modules file: ${fileName}`);
            return false;
        }

        // Then check configured patterns
        for (const pattern of excludePatterns) {
            if (
                this.matchesPattern(relativePath, pattern) ||
                this.matchesPattern(fileName, pattern)
            ) {
                this.loggingService.debug(
                    `Skipping file matching pattern '${pattern}': ${fileName}`
                );
                return false;
            }
        }

        this.loggingService.debug(`Processing document: ${fileName} (${document.languageId})`);
        return true;
    }

    private matchesPattern(filePath: string, pattern: string): boolean {
        // Convert glob pattern to regex
        const regexPattern = pattern
            .replace(/\*\*/g, '.*') // ** matches any path
            .replace(/\*/g, '[^/\\\\]*') // * matches any filename chars except path separators
            .replace(/\./g, '\\.'); // Escape dots

        // Make it case insensitive and match the whole string
        const regex = new RegExp(`^${regexPattern}$`, 'i');

        // Test both forward and backward slashes for cross-platform compatibility
        const normalizedPath = filePath.replace(/\\/g, '/');
        return regex.test(normalizedPath) || regex.test(filePath);
    }

    private isAngularProject(): boolean {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (!workspaceFolders) return false;

        for (const folder of workspaceFolders) {
            const angularJsonPath = path.join(folder.uri.fsPath, 'angular.json');
            try {
                if (fs.existsSync(angularJsonPath)) {
                    return true;
                }
            } catch {
                // Ignore errors
            }
        }
        return false;
    }

    // Temporarily disabled - will be re-enabled once FileCoverageExecutor is fixed
    /*
    private async executeCoverageForFile(document: vscode.TextDocument, trigger: 'open' | 'change'): Promise<void> {
        await this.errorHandlingService.safeExecute(
            async () => {
                this.loggingService.info(`Executing coverage for ${document.fileName} (${trigger})`);
                
                // Show loading indicator
                this.statusBarService.showLoading(`Running coverage for ${path.basename(document.fileName)}...`);
                
                try {
                    // Execute coverage for the specific file
                    const result = await this.fileCoverageExecutor.executeCoverageForFile(document.uri.fsPath, trigger);
                    
                    if (result.success && result.coverage) {
                        // Update UI with coverage data
                        await this.updateCoverageDisplay(document, result.coverage, result.testsPassed);
                        
                        // Cache the result
                        this.performanceCache.setCachedCoverage(document.uri.fsPath, result.coverage);
                        
                        this.loggingService.info(`Coverage completed for ${document.fileName}: ${result.coverage.lines.percentage}% (Tests: ${result.testsPassed ? 'PASSED' : 'FAILED'})`);
                    } else {
                        // Show error state
                        await this.updateCoverageDisplay(document, null, false, result.error);
                        this.loggingService.warn(`Coverage failed for ${document.fileName}: ${result.error}`);
                    }
                } catch (error) {
                    await this.updateCoverageDisplay(document, null, false, 'Coverage execution failed');
                    throw error;
                }
            },
            { operation: `execute coverage for file (${trigger})`, filePath: document.fileName }
        );
    }
    */

    // Temporarily disabled - will be re-enabled once FileCoverageExecutor is fixed
    /*
    private async updateCoverageDisplay(
        document: vscode.TextDocument, 
        coverage: FileCoverage | null, 
        testsPassed: boolean,
        error?: string
    ): Promise<void> {
        const editor = vscode.window.activeTextEditor;
        const coverageReport = this.coverageProvider.getCoverageReport();
        
        if (coverage) {
            // Update status bar with test status indicator
            const statusText = testsPassed ? '✅' : '❌';
            this.statusBarService.updateCoverage(coverage, `${statusText} ${document.fileName}`, coverageReport || undefined);
            
            // Update decorations with test status colors
            if (editor && editor.document === document) {
                this.decorationService.updateDecorations(editor, coverage, testsPassed);
                this.editorTitleService.updateEditorTitle(editor, coverage);
            }
            
            // Update hover provider
            this.hoverProvider.updateCoverageData(document.uri.fsPath, coverage);
        } else {
            // Show error state
            const errorText = error ? `❌ ${error}` : '❌ No coverage';
            this.statusBarService.showError(errorText);
            
            if (editor && editor.document === document) {
                this.decorationService.clearDecorations(editor);
                this.editorTitleService.updateEditorTitle(editor, null);
            }
        }
    }
    */

    private async updateCoverageForDocument(document: vscode.TextDocument): Promise<void> {
        try {
            this.loggingService.debug(`Updating coverage for: ${document.fileName}`);

            // Check cache first for performance
            let coverage = this.performanceCache.getCachedCoverage(document.uri.fsPath);

            if (!coverage) {
                coverage = await this.coverageProvider.getCoverageForFile(document.uri.fsPath);
                if (coverage) {
                    this.performanceCache.setCachedCoverage(document.uri.fsPath, coverage);
                }
            }

            if (coverage) {
                this.loggingService.info(
                    `Coverage found for ${document.fileName}: ${coverage.lines.percentage}%`
                );

                // Get coverage report for framework information
                const coverageReport = this.coverageProvider.getCoverageReport();

                // Update all UI components
                this.statusBarService.updateCoverage(
                    coverage,
                    document.fileName,
                    coverageReport || undefined
                );

                const editor = vscode.window.activeTextEditor;
                if (editor && editor.document === document) {
                    this.decorationService.updateDecorations(editor, coverage);
                    this.editorTitleService.updateEditorTitle(editor, coverage);
                }

                // Update hover provider data
                this.hoverProvider.updateCoverageData(document.uri.fsPath, coverage);
                this.hoverProvider.updateCoverageReport(coverageReport);
            } else {
                this.loggingService.warn(`No coverage data found for: ${document.fileName}`);
                const coverageReport = this.coverageProvider.getCoverageReport();
                const missingCoverage = this.buildMissingCoverageContext();
                this.statusBarService.updateCoverage(
                    null,
                    document.fileName,
                    coverageReport || undefined,
                    missingCoverage
                );

                // Explain how to generate coverage instead of leaving the hover empty
                this.hoverProvider.updateWorkspaceContext({
                    reportsFound: missingCoverage.hasReports,
                    searchedReportPaths: missingCoverage.searchedPaths,
                    suggestedCommand: missingCoverage.suggestedCommand,
                    frameworkLabel: this.getDetectedFrameworkLabel(),
                });

                const editor = vscode.window.activeTextEditor;
                if (editor && editor.document === document) {
                    this.decorationService.clearDecorations(editor);
                    this.editorTitleService.updateEditorTitle(editor, null);
                }
            }
        } catch (error) {
            this.loggingService.error('Failed to update coverage for document', error);
            this.statusBarService.showError();
        }
    }

    public dispose(): void {
        this.loggingService.info('Disposing CoverageManager');
        this.disposables.forEach(d => {
            d.dispose();
        });
        this.coverageProvider.dispose();
        this.statusBarService.dispose();
        this.decorationService.dispose();
        this.editorTitleService.dispose();
        this.quickActionService.dispose();
        this.hoverProvider.dispose();
        this.performanceCache.dispose();
        if (this.realTimeCoverageExecutor) {
            this.realTimeCoverageExecutor.dispose();
        }
    }
}
