import * as fs from 'fs';
import * as vscode from 'vscode';
import { FrameworkDetectionService } from '../services/FrameworkDetectionService';
import { ProjectType, TestFramework } from '../types/Coverage';

// Mock fs module
jest.mock('fs');
const mockFs = fs as jest.Mocked<typeof fs>;

// Mock vscode workspace
const mockWorkspaceFolder: vscode.WorkspaceFolder = {
    uri: vscode.Uri.file('/test/workspace'),
    name: 'test-workspace',
    index: 0,
};

/**
 * Configure the fs mocks with a realistic view of the workspace: only the files
 * listed below exist, anything else fails with ENOENT like a real file system.
 */
const mockWorkspaceFiles = (files: Record<string, string>) => {
    const find = (filePath: string) =>
        Object.keys(files).find(file => filePath.replace(/\\/g, '/').endsWith(file));

    mockFs.promises.stat = jest.fn(async (filePath: any) => {
        if (find(String(filePath))) {
            return {} as any;
        }
        throw new Error('ENOENT: no such file or directory');
    }) as any;

    mockFs.promises.readFile = jest.fn(async (filePath: any) => {
        const match = find(String(filePath));
        if (!match) {
            throw new Error('ENOENT: no such file or directory');
        }
        return files[match] as any;
    }) as any;
};

describe('FrameworkDetectionService', () => {
    let service: FrameworkDetectionService;

    beforeEach(() => {
        service = new FrameworkDetectionService();
        jest.clearAllMocks();
    });

    describe('detectFramework', () => {
        it('should detect Jest framework from package.json', async () => {
            const packageJson = {
                dependencies: {},
                devDependencies: {
                    jest: '^29.0.0',
                    '@types/jest': '^29.0.0',
                },
                scripts: {
                    test: 'jest',
                },
            };

            mockFs.promises.stat = jest.fn().mockResolvedValue({});
            mockFs.promises.readFile = jest.fn().mockResolvedValue(JSON.stringify(packageJson));

            const result = await service.detectFramework(mockWorkspaceFolder);

            expect(result.testFramework).toBe(TestFramework.Jest);
            expect(result.confidence).toBeGreaterThan(50);
            expect(result.detectedFrom).toContain('package.json');
        });

        it('should detect Vitest framework from package.json', async () => {
            const packageJson = {
                dependencies: {},
                devDependencies: {
                    vitest: '^0.34.0',
                },
                scripts: {
                    test: 'vitest',
                },
            };

            mockFs.promises.stat = jest.fn().mockResolvedValue({});
            mockFs.promises.readFile = jest.fn().mockResolvedValue(JSON.stringify(packageJson));

            const result = await service.detectFramework(mockWorkspaceFolder);

            expect(result.testFramework).toBe(TestFramework.Vitest);
            expect(result.confidence).toBeGreaterThan(50);
        });

        it('should detect Angular project with Karma', async () => {
            const packageJson = {
                dependencies: {
                    '@angular/core': '^16.0.0',
                },
                devDependencies: {
                    karma: '^6.4.0',
                    'karma-core': '^2.0.0',
                },
            };

            const angularJson = {
                projects: {
                    'my-app': {
                        architect: {
                            test: {
                                builder: '@angular-devkit/build-angular:karma',
                            },
                        },
                    },
                },
            };

            mockFs.promises.stat = jest
                .fn()
                .mockResolvedValueOnce({}) // package.json
                .mockResolvedValueOnce({}); // angular.json

            mockFs.promises.readFile = jest
                .fn()
                .mockResolvedValueOnce(JSON.stringify(packageJson))
                .mockResolvedValueOnce(JSON.stringify(angularJson));

            const result = await service.detectFramework(mockWorkspaceFolder);

            expect(result.projectType).toBe(ProjectType.Angular);
            expect(result.testFramework).toBe(TestFramework.Karma);
            expect(result.confidence).toBeGreaterThan(70);
            expect(result.detectedFrom).toContain('package.json');
            expect(result.detectedFrom).toContain('angular.json');
        });

        it('should detect React project with Jest', async () => {
            const packageJson = {
                dependencies: {
                    react: '^18.0.0',
                    'react-dom': '^18.0.0',
                },
                devDependencies: {
                    jest: '^29.0.0',
                    '@testing-library/react': '^13.0.0',
                },
            };

            mockFs.promises.stat = jest.fn().mockResolvedValue({});
            mockFs.promises.readFile = jest.fn().mockResolvedValue(JSON.stringify(packageJson));

            const result = await service.detectFramework(mockWorkspaceFolder);

            expect(result.projectType).toBe(ProjectType.React);
            expect(result.testFramework).toBe(TestFramework.Jest);
            expect(result.confidence).toBeGreaterThan(60);
        });

        it('should detect Vue project with Vitest', async () => {
            const packageJson = {
                dependencies: {
                    vue: '^3.0.0',
                },
                devDependencies: {
                    vitest: '^0.34.0',
                },
            };

            mockFs.promises.stat = jest
                .fn()
                .mockResolvedValueOnce({}) // package.json
                .mockRejectedValueOnce(new Error('Not found')) // vue.config.js
                .mockResolvedValueOnce({}); // vite.config.js

            mockFs.promises.readFile = jest.fn().mockResolvedValue(JSON.stringify(packageJson));

            const result = await service.detectFramework(mockWorkspaceFolder);

            expect(result.projectType).toBe(ProjectType.Vue);
            expect(result.testFramework).toBe(TestFramework.Vitest);
            expect(result.confidence).toBeGreaterThan(60);
        });

        it('should detect framework from config files', async () => {
            mockFs.promises.stat = jest
                .fn()
                .mockRejectedValueOnce(new Error('package.json not found'))
                .mockRejectedValueOnce(new Error('angular.json not found'))
                .mockRejectedValueOnce(new Error('vue.config.js not found'))
                .mockRejectedValueOnce(new Error('vite.config.js not found'))
                .mockResolvedValueOnce({}); // jest.config.js

            const result = await service.detectFramework(mockWorkspaceFolder);

            expect(result.testFramework).toBe(TestFramework.Jest);
            expect(result.detectedFrom).toContain('jest.config.js');
        });

        it('should handle detection failure gracefully', async () => {
            mockFs.promises.stat = jest.fn().mockRejectedValue(new Error('File not found'));

            const result = await service.detectFramework(mockWorkspaceFolder);

            expect(result.projectType).toBe(ProjectType.Unknown);
            expect(result.testFramework).toBe(TestFramework.Unknown);
            expect(result.confidence).toBe(0);
            expect(result.detectedFrom).toEqual([]);
        });

        it('should detect framework from test scripts', async () => {
            const packageJson = {
                dependencies: {},
                devDependencies: {},
                scripts: {
                    test: 'vitest run',
                    'test:coverage': 'vitest run --coverage',
                },
            };

            mockFs.promises.stat = jest.fn().mockResolvedValue({});
            mockFs.promises.readFile = jest.fn().mockResolvedValue(JSON.stringify(packageJson));

            const result = await service.detectFramework(mockWorkspaceFolder);

            expect(result.testFramework).toBe(TestFramework.Vitest);
            expect(result.confidence).toBeGreaterThan(0);
        });

        it('should prioritize dependency detection over script detection', async () => {
            const packageJson = {
                dependencies: {},
                devDependencies: {
                    jest: '^29.0.0',
                },
                scripts: {
                    test: 'vitest run', // Conflicting script
                },
            };

            mockFs.promises.stat = jest.fn().mockResolvedValue({});
            mockFs.promises.readFile = jest.fn().mockResolvedValue(JSON.stringify(packageJson));

            const result = await service.detectFramework(mockWorkspaceFolder);

            expect(result.testFramework).toBe(TestFramework.Jest);
        });
    });

    describe('caching', () => {
        it('should cache detection results', async () => {
            const packageJson = {
                dependencies: {},
                devDependencies: {
                    jest: '^29.0.0',
                },
            };

            mockWorkspaceFiles({
                'package.json': JSON.stringify(packageJson),
            });

            // First call
            const result1 = await service.detectFramework(mockWorkspaceFolder);

            // Second call should use cache
            const result2 = await service.detectFramework(mockWorkspaceFolder);

            expect(result1).toEqual(result2);
            expect(mockFs.promises.readFile).toHaveBeenCalledTimes(1);
        });

        it('should provide cache statistics', () => {
            const stats = service.getCacheStats();
            expect(stats).toHaveProperty('size');
            expect(stats).toHaveProperty('entries');
            expect(Array.isArray(stats.entries)).toBe(true);
        });

        it('should clear cache when requested', () => {
            service.clearCache();
            const stats = service.getCacheStats();
            expect(stats.size).toBe(0);
        });
    });

    describe('display names', () => {
        it('should return correct framework display names', () => {
            expect(service.getFrameworkDisplayName(TestFramework.Jest)).toBe('Jest');
            expect(service.getFrameworkDisplayName(TestFramework.Vitest)).toBe('Vitest');
            expect(service.getFrameworkDisplayName(TestFramework.Karma)).toBe('Karma');
            expect(service.getFrameworkDisplayName(TestFramework.Jasmine)).toBe('Jasmine');
            expect(service.getFrameworkDisplayName(TestFramework.Mocha)).toBe('Mocha');
            expect(service.getFrameworkDisplayName(TestFramework.Unknown)).toBe('Unknown');
        });

        it('should return correct project type display names', () => {
            expect(service.getProjectTypeDisplayName(ProjectType.Angular)).toBe('Angular');
            expect(service.getProjectTypeDisplayName(ProjectType.React)).toBe('React');
            expect(service.getProjectTypeDisplayName(ProjectType.Vue)).toBe('Vue');
            expect(service.getProjectTypeDisplayName(ProjectType.Node)).toBe('Node.js');
            expect(service.getProjectTypeDisplayName(ProjectType.Unknown)).toBe('Unknown');
        });

        it('should suggest the coverage command for each framework', () => {
            expect(service.getSuggestedCoverageCommand(TestFramework.Jest)).toBe(
                'npx jest --coverage'
            );
            expect(service.getSuggestedCoverageCommand(TestFramework.Vitest)).toBe(
                'npx vitest run --coverage'
            );
            expect(
                service.getSuggestedCoverageCommand(TestFramework.Karma, ProjectType.Angular)
            ).toBe('ng test --code-coverage --watch=false');
            expect(service.getSuggestedCoverageCommand(TestFramework.Jasmine)).toBe(
                'npx nyc jasmine'
            );
            expect(service.getSuggestedCoverageCommand(TestFramework.Mocha)).toBe('npx nyc mocha');
        });

        it('should fall back to the package script for unknown frameworks', () => {
            expect(service.getSuggestedCoverageCommand(TestFramework.Unknown)).toBe(
                'npm test -- --coverage'
            );
            expect(
                service.getSuggestedCoverageCommand(TestFramework.Unknown, ProjectType.Angular)
            ).toBe('ng test --code-coverage --watch=false');
        });
    });

    describe('edge cases', () => {
        it('should handle malformed package.json', async () => {
            mockWorkspaceFiles({
                'package.json': 'invalid json',
            });

            const result = await service.detectFramework(mockWorkspaceFolder);

            expect(result.projectType).toBe(ProjectType.Unknown);
            expect(result.testFramework).toBe(TestFramework.Unknown);
        });

        it('should handle missing dependencies section', async () => {
            const packageJson = {
                name: 'test-project',
                version: '1.0.0',
                // No dependencies or devDependencies
            };

            mockWorkspaceFiles({
                'package.json': JSON.stringify(packageJson),
            });

            const result = await service.detectFramework(mockWorkspaceFolder);

            expect(result.projectType).toBe(ProjectType.Node);
            expect(result.testFramework).toBe(TestFramework.Unknown);
        });

        it('should handle multiple framework indicators', async () => {
            const packageJson = {
                dependencies: {
                    react: '^18.0.0',
                },
                devDependencies: {
                    jest: '^29.0.0',
                    vitest: '^0.34.0', // Multiple test frameworks
                },
            };

            mockFs.promises.stat = jest.fn().mockResolvedValue({});
            mockFs.promises.readFile = jest.fn().mockResolvedValue(JSON.stringify(packageJson));

            const result = await service.detectFramework(mockWorkspaceFolder);

            expect(result.projectType).toBe(ProjectType.React);
            // Should prefer Jest over Vitest (first match wins)
            expect(result.testFramework).toBe(TestFramework.Jest);
        });
    });
});
