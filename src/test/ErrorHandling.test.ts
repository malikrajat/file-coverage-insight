import { ErrorHandlingService } from '../services/ErrorHandlingService';
import { LoggingService } from '../services/LoggingService';
import { TelemetryService } from '../services/TelemetryService';
import { WorkspaceTrustService } from '../services/WorkspaceTrustService';

// Mock vscode module
jest.mock('vscode', () => {
    const mockOutputChannel = {
        appendLine: jest.fn(),
        show: jest.fn(),
        clear: jest.fn(),
        dispose: jest.fn(),
    };

    return {
        workspace: {
            getConfiguration: jest.fn(),
            isTrusted: true,
            onDidChangeConfiguration: jest.fn(() => ({ dispose: jest.fn() })),
            onDidGrantWorkspaceTrust: jest.fn(() => ({ dispose: jest.fn() })),
        },
        window: {
            createOutputChannel: jest.fn(() => mockOutputChannel),
            showInformationMessage: jest.fn().mockResolvedValue(undefined),
            showWarningMessage: jest.fn().mockResolvedValue(undefined),
            showErrorMessage: jest.fn().mockResolvedValue(undefined),
        },
        Disposable: jest.fn(() => ({ dispose: jest.fn() })),
    };
});

// Mock VS Code API
const mockContext = {
    globalState: {
        get: jest.fn(),
        update: jest.fn(),
    },
    subscriptions: [],
} as any;

describe('Error Handling & Telemetry Services', () => {
    let loggingService: LoggingService;
    let telemetryService: TelemetryService;
    let workspaceTrustService: WorkspaceTrustService;
    let errorHandlingService: ErrorHandlingService;

    beforeEach(() => {
        jest.clearAllMocks();

        // Mock configuration
        const vscode = require('vscode');
        vscode.workspace.getConfiguration.mockReturnValue({
            get: jest.fn((key: string, defaultValue?: any) => {
                switch (key) {
                    case 'telemetryEnabled':
                        return false;
                    case 'logLevel':
                        return 'info';
                    default:
                        return defaultValue;
                }
            }),
        });

        // Initialize services
        loggingService = LoggingService.getInstance();
        telemetryService = TelemetryService.getInstance(mockContext, loggingService);
        workspaceTrustService = WorkspaceTrustService.getInstance(loggingService);
        errorHandlingService = ErrorHandlingService.getInstance(loggingService);
        errorHandlingService.setTelemetryService(telemetryService);
    });

    describe('LoggingService', () => {
        it('should create output channel', () => {
            const vscode = require('vscode');
            expect(vscode.window.createOutputChannel).toHaveBeenCalledWith('File Coverage');
        });

        it('should log messages at appropriate levels', () => {
            const vscode = require('vscode');
            const mockChannel = vscode.window.createOutputChannel();

            loggingService.error('Test error');
            loggingService.warn('Test warning');
            loggingService.info('Test info');
            loggingService.debug('Test debug');

            expect(mockChannel.appendLine).toHaveBeenCalledTimes(3); // debug filtered out at info level
        });

        it('should format messages with timestamp and level', () => {
            const vscode = require('vscode');
            const mockChannel = vscode.window.createOutputChannel();

            loggingService.error('Test message');

            const call = mockChannel.appendLine.mock.calls[0][0];
            expect(call).toMatch(
                /\[\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z\] ERROR Test message/
            );
        });

        it('should show error notifications with details option', () => {
            const vscode = require('vscode');
            loggingService.errorWithNotification('Test error');

            expect(vscode.window.showErrorMessage).toHaveBeenCalledWith(
                'File Coverage: Test error',
                'Show Details'
            );
        });
    });

    describe('TelemetryService', () => {
        it('should not collect data when disabled', async () => {
            await telemetryService.recordActivation();
            await telemetryService.recordParseError('lcov');

            expect(mockContext.globalState.update).not.toHaveBeenCalled();
        });

        it('should collect data when enabled', async () => {
            const vscode = require('vscode');
            // Enable telemetry
            vscode.workspace.getConfiguration.mockReturnValue({
                get: jest.fn((key: string) => (key === 'telemetryEnabled' ? true : 'info')),
            });

            // Create new instance with telemetry enabled
            const enabledTelemetry = TelemetryService.getInstance(mockContext, loggingService);

            await enabledTelemetry.recordActivation();

            expect(mockContext.globalState.update).toHaveBeenCalled();
        });

        it('should show telemetry info when disabled', async () => {
            const vscode = require('vscode');
            await telemetryService.showTelemetryInfo();

            expect(vscode.window.showInformationMessage).toHaveBeenCalledWith(
                expect.stringContaining('Telemetry is disabled'),
                'Enable Telemetry',
                'Privacy Policy'
            );
        });

        it('should clear telemetry data', async () => {
            await telemetryService.clearTelemetryData();

            expect(mockContext.globalState.update).toHaveBeenCalledWith('telemetryData', undefined);
        });
    });

    describe('WorkspaceTrustService', () => {
        it('should return true for trusted workspace', () => {
            expect(workspaceTrustService.isWorkspaceTrusted()).toBe(true);
        });

        it('should validate trust for commands', async () => {
            const result = await workspaceTrustService.validateTrustForCommand('test command');
            expect(result).toBe(true);
        });

        it('should block commands in untrusted workspace', async () => {
            const vscode = require('vscode');
            // Mock untrusted workspace
            vscode.workspace.isTrusted = false;
            const untrustedService = WorkspaceTrustService.getInstance(loggingService);

            vscode.window.showWarningMessage.mockResolvedValue(undefined);

            const result = await untrustedService.validateTrustForCommand('test command');
            expect(result).toBe(false);
            expect(vscode.window.showWarningMessage).toHaveBeenCalled();
        });

        it('should allow read operations in untrusted workspace', async () => {
            const vscode = require('vscode');
            vscode.workspace.isTrusted = false;
            const untrustedService = WorkspaceTrustService.getInstance(loggingService);

            vscode.window.showInformationMessage.mockResolvedValue('Continue Anyway');

            const result = await untrustedService.validateTrustForFileOperation('read', 'test.ts');
            expect(result).toBe(true);
        });
    });

    describe('ErrorHandlingService', () => {
        it('should handle parse errors gracefully', async () => {
            const error = new Error('Parse failed');

            await errorHandlingService.handleParseError(error, {
                operation: 'parse coverage',
                filePath: 'coverage.json',
            });

            const vscode = require('vscode');
            expect(vscode.window.showWarningMessage).toHaveBeenCalledWith(
                expect.stringContaining('Failed to parse'),
                'Show Details',
                'Check File Format'
            );
        });

        it('should handle file system errors gracefully', async () => {
            const error = new Error('ENOENT: file not found');

            await errorHandlingService.handleFileSystemError(error, {
                operation: 'read coverage file',
                filePath: 'missing.json',
            });

            const vscode = require('vscode');
            expect(vscode.window.showWarningMessage).toHaveBeenCalledWith(
                expect.stringContaining('File system error'),
                'Show Details',
                'Retry'
            );
        });

        it('should wrap async operations safely', async () => {
            const mockOperation = jest.fn().mockRejectedValue(new Error('Test error'));

            const result = await errorHandlingService.safeExecute(
                mockOperation,
                { operation: 'test operation' },
                'fallback'
            );

            expect(result).toBe('fallback');
            expect(mockOperation).toHaveBeenCalled();
        });

        it('should wrap sync operations safely', () => {
            const mockOperation = jest.fn().mockImplementation(() => {
                throw new Error('Test error');
            });

            const result = errorHandlingService.safeExecuteSync(
                mockOperation,
                { operation: 'test sync operation' },
                'fallback'
            );

            expect(result).toBe('fallback');
            expect(mockOperation).toHaveBeenCalled();
        });

        it('should infer parse type from file path', async () => {
            const error = new Error('Parse failed');

            await errorHandlingService.handleParseError(error, {
                operation: 'parse coverage',
                filePath: 'coverage/lcov.info',
            });

            // Should identify as lcov type
            const vscode = require('vscode');
            expect(vscode.window.showWarningMessage).toHaveBeenCalledWith(
                expect.stringContaining('lcov'),
                'Show Details',
                'Check File Format'
            );
        });

        it('should handle configuration errors with settings link', async () => {
            const error = new Error('Invalid configuration');

            await errorHandlingService.handleConfigurationError(error, {
                operation: 'load config',
            });

            const vscode = require('vscode');
            expect(vscode.window.showWarningMessage).toHaveBeenCalledWith(
                expect.stringContaining('configuration issue'),
                'Open Settings',
                'Show Details'
            );
        });
    });

    describe('Integration', () => {
        it('should record telemetry for parse errors when enabled', async () => {
            const vscode = require('vscode');
            // Enable telemetry
            vscode.workspace.getConfiguration.mockReturnValue({
                get: jest.fn((key: string) => (key === 'telemetryEnabled' ? true : 'info')),
            });

            const enabledTelemetry = TelemetryService.getInstance(mockContext, loggingService);
            const errorService = ErrorHandlingService.getInstance(loggingService);
            errorService.setTelemetryService(enabledTelemetry);

            const error = new Error('Parse failed');
            await errorService.handleParseError(error, {
                operation: 'parse coverage',
                filePath: 'coverage.json',
            });

            // Should record telemetry
            expect(mockContext.globalState.update).toHaveBeenCalled();
        });

        it('should not record telemetry when disabled', async () => {
            const error = new Error('Parse failed');
            await errorHandlingService.handleParseError(error, {
                operation: 'parse coverage',
                filePath: 'coverage.json',
            });

            // Should not record telemetry
            expect(mockContext.globalState.update).not.toHaveBeenCalled();
        });
    });
});
