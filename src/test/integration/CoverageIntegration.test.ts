import * as fs from 'fs';
import * as path from 'path';
import { CoverageParser } from '../../parsers/CoverageParser';
import { FrameworkDetectionService } from '../../services/FrameworkDetectionService';
import { PerformanceCacheService } from '../../services/PerformanceCacheService';
import { ProjectType, TestFramework } from '../../types/Coverage';

describe('Coverage Integration Tests', () => {
    let parser: CoverageParser;
    let frameworkDetection: FrameworkDetectionService;
    let cache: PerformanceCacheService;

    beforeEach(() => {
        parser = new CoverageParser();
        frameworkDetection = new FrameworkDetectionService();
        cache = new PerformanceCacheService();
    });

    afterEach(() => {
        cache.dispose();
    });

    describe('end-to-end coverage parsing', () => {
        it('should parse Jest coverage-summary.json and cache results', () => {
            const mockData = fs.readFileSync(
                path.join(__dirname, '..', 'mocks', 'coverage-summary.json'),
                'utf8'
            );

            // Parse coverage
            const result = parser.parseCoverageSummaryJson(mockData);

            // Verify parsing results
            expect(result.size).toBe(4);

            const appComponent = result.get('src/app.component.ts');
            expect(appComponent).toBeDefined();
            expect(appComponent!.lines.percentage).toBe(88);

            // Cache the results
            cache.setCoverageData(result);

            // Verify caching
            const cached = cache.getCachedCoverage('src/app.component.ts');
            expect(cached).toEqual(appComponent);

            // Verify cache statistics
            const stats = cache.getCacheStats();
            expect(stats.size).toBe(4);
            expect(stats.isValid).toBe(true);
        });

        it('should parse LCOV format and handle path normalization', () => {
            const mockData = fs.readFileSync(
                path.join(__dirname, '..', 'mocks', 'lcov.info'),
                'utf8'
            );

            const result = parser.parseLcovCoverage(mockData);

            expect(result.size).toBe(3);

            // Test path normalization
            const windowsPath = 'src\\app.component.ts';
            const unixPath = 'src/app.component.ts';

            cache.setCoverageData(result);

            const coverage1 = cache.getCachedCoverage(windowsPath);
            const coverage2 = cache.getCachedCoverage(unixPath);

            expect(coverage1).toEqual(coverage2);
            expect(coverage1).toBeDefined();
        });

        it('should parse V8 coverage and extract function information', () => {
            const mockData = fs.readFileSync(
                path.join(__dirname, '..', 'mocks', 'v8-final.json'),
                'utf8'
            );

            const result = parser.parseV8Coverage(mockData);

            expect(result.size).toBe(3);

            const appComponent = result.get('file:///src/app.component.ts');
            expect(appComponent).toBeDefined();
            expect(appComponent!.functions.total).toBe(5);
            expect(appComponent!.functions.covered).toBe(4);
            expect(appComponent!.functions.percentage).toBe(80);
        });

        it('should handle multiple coverage formats in sequence', () => {
            // Parse different formats
            const summaryData = fs.readFileSync(
                path.join(__dirname, '..', 'mocks', 'coverage-summary.json'),
                'utf8'
            );
            const lcovData = fs.readFileSync(
                path.join(__dirname, '..', 'mocks', 'lcov.info'),
                'utf8'
            );
            const v8Data = fs.readFileSync(
                path.join(__dirname, '..', 'mocks', 'v8-final.json'),
                'utf8'
            );

            const summaryResult = parser.parseCoverageSummaryJson(summaryData);
            const lcovResult = parser.parseLcovCoverage(lcovData);
            const v8Result = parser.parseV8Coverage(v8Data);

            // All should parse successfully
            expect(summaryResult.size).toBeGreaterThan(0);
            expect(lcovResult.size).toBeGreaterThan(0);
            expect(v8Result.size).toBeGreaterThan(0);

            // Cache all results
            cache.setCoverageData(summaryResult);
            expect(cache.getCacheStats().size).toBe(summaryResult.size);

            cache.setCoverageData(lcovResult);
            expect(cache.getCacheStats().size).toBe(lcovResult.size);

            cache.setCoverageData(v8Result);
            expect(cache.getCacheStats().size).toBe(v8Result.size);
        });
    });

    describe('framework detection integration', () => {
        it('should detect Jest framework and correlate with coverage format', async () => {
            const mockWorkspaceFolder = {
                uri: { fsPath: '/test/workspace' },
                name: 'test-workspace',
                index: 0,
            } as any;

            // Mock Jest package.json
            const packageJson = {
                devDependencies: {
                    jest: '^29.0.0',
                },
                scripts: {
                    test: 'jest',
                    'test:coverage': 'jest --coverage',
                },
            };

            // Mock fs calls
            jest.spyOn(fs.promises, 'stat').mockResolvedValue({} as any);
            jest.spyOn(fs.promises, 'readFile').mockResolvedValue(JSON.stringify(packageJson));

            const detection = await frameworkDetection.detectFramework(mockWorkspaceFolder);

            expect(detection.testFramework).toBe(TestFramework.Jest);
            expect(detection.confidence).toBeGreaterThan(50);

            // Parse Jest coverage format
            const summaryData = fs.readFileSync(
                path.join(__dirname, '..', 'mocks', 'coverage-summary.json'),
                'utf8'
            );
            const coverageResult = parser.parseCoverageSummaryJson(summaryData);

            // Should successfully parse Jest format
            expect(coverageResult.size).toBeGreaterThan(0);

            // Framework and coverage format should be compatible
            expect(detection.testFramework).toBe(TestFramework.Jest);
            expect(coverageResult.has('src/app.component.ts')).toBe(true);
        });

        it('should handle framework detection failure gracefully', async () => {
            const mockWorkspaceFolder = {
                uri: { fsPath: '/test/workspace' },
                name: 'test-workspace',
                index: 0,
            } as any;

            // Mock file not found
            jest.spyOn(fs.promises, 'stat').mockRejectedValue(new Error('File not found'));

            const detection = await frameworkDetection.detectFramework(mockWorkspaceFolder);

            expect(detection.testFramework).toBe(TestFramework.Unknown);
            expect(detection.projectType).toBe(ProjectType.Unknown);
            expect(detection.confidence).toBe(0);

            // Coverage parsing should still work
            const summaryData = fs.readFileSync(
                path.join(__dirname, '..', 'mocks', 'coverage-summary.json'),
                'utf8'
            );
            const coverageResult = parser.parseCoverageSummaryJson(summaryData);
            expect(coverageResult.size).toBeGreaterThan(0);
        });
    });

    describe('performance and caching integration', () => {
        it('should handle large coverage datasets efficiently', () => {
            // Create a large mock coverage dataset
            const largeCoverageMap = new Map();

            for (let i = 0; i < 1000; i++) {
                largeCoverageMap.set(`src/file${i}.ts`, {
                    filePath: `src/file${i}.ts`,
                    lines: { total: 100, covered: 80, percentage: 80, details: [] },
                    functions: { total: 10, covered: 8, percentage: 80 },
                    branches: { total: 20, covered: 16, percentage: 80 },
                    statements: { total: 120, covered: 96, percentage: 80 },
                });
            }

            // Cache the large dataset
            const startTime = Date.now();
            cache.setCoverageData(largeCoverageMap);
            const cacheTime = Date.now() - startTime;

            // Should cache quickly (under 100ms for 1000 files)
            expect(cacheTime).toBeLessThan(100);

            // Verify cache statistics
            const stats = cache.getCacheStats();
            expect(stats.size).toBe(1000);
            expect(stats.memoryUsage).toBeGreaterThan(0);

            // Test retrieval performance
            const retrievalStart = Date.now();
            for (let i = 0; i < 100; i++) {
                const cached = cache.getCachedCoverage(`src/file${i}.ts`);
                expect(cached).toBeDefined();
            }
            const retrievalTime = Date.now() - retrievalStart;

            // Should retrieve quickly - generous bound, this is a smoke check for
            // accidental O(n^2) behaviour rather than a micro benchmark.
            expect(retrievalTime).toBeLessThan(50);
        });

        it('should optimize cache when memory usage is high', () => {
            // Fill cache with many entries
            const largeCoverageMap = new Map();

            for (let i = 0; i < 1100; i++) {
                largeCoverageMap.set(`src/file${i}.ts`, {
                    filePath: `src/file${i}.ts`,
                    lines: {
                        total: 100,
                        covered: 80,
                        percentage: 80,
                        details: Array.from({ length: 50 }, (_, j) => ({
                            line: j + 1,
                            count: j % 2,
                            covered: j % 2 === 1,
                        })),
                    },
                    functions: { total: 10, covered: 8, percentage: 80 },
                    branches: { total: 20, covered: 16, percentage: 80 },
                    statements: { total: 120, covered: 96, percentage: 80 },
                });
            }

            cache.setCoverageData(largeCoverageMap);

            const statsBefore = cache.getCacheStats();
            expect(statsBefore.size).toBe(1100);

            // Optimize cache
            cache.optimizeCache();

            const statsAfter = cache.getCacheStats();
            expect(statsAfter.size).toBeLessThanOrEqual(1000);
            expect(statsAfter.memoryUsage).toBeLessThan(statsBefore.memoryUsage);
        });
    });

    describe('error handling and edge cases', () => {
        it('should handle corrupted coverage files gracefully', () => {
            const corruptedJson = '{"invalid": json}';

            expect(() => {
                parser.parseCoverageSummaryJson(corruptedJson);
            }).toThrow();

            // Cache should remain stable
            const stats = cache.getCacheStats();
            expect(stats.size).toBe(0);
        });

        it('should handle empty coverage files', () => {
            const emptyResults = [
                parser.parseCoverageSummaryJson('{}'),
                parser.parseLcovCoverage(''),
                parser.parseV8Coverage('[]'),
            ];

            emptyResults.forEach(result => {
                expect(result.size).toBe(0);
            });

            // Cache empty results
            cache.setCoverageData(emptyResults[0]);
            expect(cache.getCacheStats().size).toBe(0);
        });

        it('should handle mixed file path formats consistently', () => {
            const mixedPaths = [
                'src/app.component.ts',
                'src\\app.service.ts',
                '/absolute/path/src/utils.ts',
                'file:///src/helper.ts',
            ];

            const coverageMap = new Map();
            mixedPaths.forEach((filePath, index) => {
                coverageMap.set(filePath, {
                    filePath,
                    lines: {
                        total: 10,
                        covered: index + 5,
                        percentage: (index + 5) * 10,
                        details: [],
                    },
                    functions: { total: 2, covered: 1, percentage: 50 },
                    branches: { total: 4, covered: 2, percentage: 50 },
                    statements: { total: 12, covered: 6, percentage: 50 },
                });
            });

            cache.setCoverageData(coverageMap);

            // All paths should be accessible with normalized keys
            const normalizedPaths = [
                'src/app.component.ts',
                'src/app.service.ts',
                'absolute/path/src/utils.ts',
                'src/helper.ts',
            ];

            normalizedPaths.forEach(normalizedPath => {
                const cached = cache.getCachedCoverage(normalizedPath);
                expect(cached).toBeDefined();
            });
        });
    });
});
