import { ConfigurationService } from '../services/ConfigurationService';
import { CoverageMetric } from '../types/Coverage';

// Mock vscode configuration
const mockConfig = {
    get: jest.fn(),
    update: jest.fn(),
};

jest.mock(
    'vscode',
    () => ({
        workspace: {
            getConfiguration: jest.fn(() => mockConfig),
        },
        ConfigurationTarget: {
            Workspace: 2,
        },
    }),
    { virtual: true }
);

describe('ConfigurationService', () => {
    let configService: ConfigurationService;

    beforeEach(() => {
        jest.clearAllMocks();
        configService = new ConfigurationService();
    });

    describe('getCoverageFiles', () => {
        it('should return default coverage files', () => {
            const defaultFiles = [
                'coverage/coverage-final.json',
                'coverage/coverage-summary.json',
                'coverage/lcov.info',
                'coverage/v8-final.json',
            ];
            mockConfig.get.mockReturnValue(defaultFiles);

            expect(configService.getCoverageFiles()).toEqual(defaultFiles);
            expect(mockConfig.get).toHaveBeenCalledWith('coverageFiles', defaultFiles);
        });

        it('should return custom coverage files', () => {
            const customFiles = ['custom/coverage.json'];
            mockConfig.get.mockReturnValue(customFiles);

            expect(configService.getCoverageFiles()).toEqual(customFiles);
        });
    });

    describe('getPreferredMetric', () => {
        it('should return default metric (lines)', () => {
            mockConfig.get.mockReturnValue(CoverageMetric.Lines);
            expect(configService.getPreferredMetric()).toBe(CoverageMetric.Lines);
        });

        it('should return custom metric', () => {
            mockConfig.get.mockReturnValue(CoverageMetric.Functions);
            expect(configService.getPreferredMetric()).toBe(CoverageMetric.Functions);
        });
    });

    describe('getThresholds', () => {
        it('should return default thresholds', () => {
            const defaultThresholds = { red: 50, yellow: 80 };
            mockConfig.get.mockReturnValue(defaultThresholds);

            expect(configService.getThresholds()).toEqual(defaultThresholds);
            expect(mockConfig.get).toHaveBeenCalledWith('thresholds', defaultThresholds);
        });

        it('should return custom thresholds', () => {
            const customThresholds = { red: 60, yellow: 90 };
            mockConfig.get.mockReturnValue(customThresholds);

            expect(configService.getThresholds()).toEqual(customThresholds);
        });
    });

    describe('boolean settings', () => {
        it('should return refresh on save setting', () => {
            mockConfig.get.mockReturnValue(true);
            expect(configService.getRefreshOnSave()).toBe(true);
            expect(mockConfig.get).toHaveBeenCalledWith('refreshOnSave', true);
        });

        it('should return show in status bar setting', () => {
            mockConfig.get.mockReturnValue(false);
            expect(configService.getShowInStatusBar()).toBe(false);
            expect(mockConfig.get).toHaveBeenCalledWith('showInStatusBar', true);
        });

        it('should return gutter decorations setting', () => {
            mockConfig.get.mockReturnValue(true);
            expect(configService.getGutterDecorations()).toBe(true);
            expect(mockConfig.get).toHaveBeenCalledWith('gutterDecorations', false);
        });

        it('should return auto detect framework setting', () => {
            mockConfig.get.mockReturnValue(false);
            expect(configService.getAutoDetectFramework()).toBe(false);
            expect(mockConfig.get).toHaveBeenCalledWith('autoDetectFramework', true);
        });
    });

    describe('getRunTestsCommand', () => {
        it('should return empty string by default', () => {
            mockConfig.get.mockReturnValue('');
            expect(configService.getRunTestsCommand()).toBe('');
        });

        it('should return custom test command', () => {
            const command = 'npm test -- --coverage';
            mockConfig.get.mockReturnValue(command);
            expect(configService.getRunTestsCommand()).toBe(command);
        });
    });

    describe('getConfiguration', () => {
        it('should return complete configuration object', () => {
            mockConfig.get
                .mockReturnValueOnce(['coverage/lcov.info']) // coverageFiles
                .mockReturnValueOnce(CoverageMetric.Functions) // preferredMetric
                .mockReturnValueOnce({ red: 60, yellow: 85 }) // thresholds
                .mockReturnValueOnce(false) // refreshOnSave
                .mockReturnValueOnce(true) // showInStatusBar
                .mockReturnValueOnce('jest --coverage') // runTestsCommand
                .mockReturnValueOnce(true) // gutterDecorations
                .mockReturnValueOnce(false); // autoDetectFramework

            const config = configService.getConfiguration();

            expect(config).toEqual({
                coverageFiles: ['coverage/lcov.info'],
                preferredMetric: CoverageMetric.Functions,
                thresholds: { red: 60, yellow: 85 },
                refreshOnSave: false,
                showInStatusBar: true,
                runTestsCommand: 'jest --coverage',
                gutterDecorations: true,
                autoDetectFramework: false,
            });
        });
    });

    describe('updateConfiguration', () => {
        it('should update multiple configuration values', async () => {
            mockConfig.update.mockResolvedValue(undefined);

            const updates = {
                coverageFiles: ['custom/coverage.json'],
                preferredMetric: CoverageMetric.Branches,
                thresholds: { red: 70, yellow: 90 },
            };

            await configService.updateConfiguration(updates);

            expect(mockConfig.update).toHaveBeenCalledWith(
                'coverageFiles',
                updates.coverageFiles,
                2
            );
            expect(mockConfig.update).toHaveBeenCalledWith(
                'preferredMetric',
                updates.preferredMetric,
                2
            );
            expect(mockConfig.update).toHaveBeenCalledWith('thresholds', updates.thresholds, 2);
        });

        it('should only update provided values', async () => {
            mockConfig.update.mockResolvedValue(undefined);

            const updates = {
                showInStatusBar: false,
            };

            await configService.updateConfiguration(updates);

            expect(mockConfig.update).toHaveBeenCalledTimes(1);
            expect(mockConfig.update).toHaveBeenCalledWith('showInStatusBar', false, 2);
        });
    });

    describe('color and icon helpers', () => {
        beforeEach(() => {
            mockConfig.get.mockReturnValue({ red: 50, yellow: 80 });
        });

        describe('getColorForPercentage', () => {
            it('should return red color for low coverage', () => {
                const color = configService.getColorForPercentage(30);
                expect(color).toBe('#f44336');
            });

            it('should return orange color for medium coverage', () => {
                const color = configService.getColorForPercentage(65);
                expect(color).toBe('#ff9800');
            });

            it('should return green color for high coverage', () => {
                const color = configService.getColorForPercentage(90);
                expect(color).toBe('#4caf50');
            });

            it('should handle edge cases correctly', () => {
                expect(configService.getColorForPercentage(50)).toBe('#ff9800'); // Exactly at red threshold
                expect(configService.getColorForPercentage(80)).toBe('#4caf50'); // Exactly at yellow threshold
            });
        });

        describe('getIconForPercentage', () => {
            it('should return error icon for low coverage', () => {
                const icon = configService.getIconForPercentage(30);
                expect(icon).toBe('$(error)');
            });

            it('should return warning icon for medium coverage', () => {
                const icon = configService.getIconForPercentage(65);
                expect(icon).toBe('$(warning)');
            });

            it('should return check icon for high coverage', () => {
                const icon = configService.getIconForPercentage(90);
                expect(icon).toBe('$(check)');
            });
        });
    });

    describe('refresh', () => {
        it('should refresh configuration', () => {
            const mockGetConfiguration = jest.fn().mockReturnValue(mockConfig);
            require('vscode').workspace.getConfiguration = mockGetConfiguration;

            configService.refresh();

            expect(mockGetConfiguration).toHaveBeenCalledWith('fileCoverage');
        });
    });
});
