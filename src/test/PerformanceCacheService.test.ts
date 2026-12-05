import { PerformanceCacheService } from '../services/PerformanceCacheService';
import type { FileCoverage } from '../types/Coverage';

describe('PerformanceCacheService', () => {
    let cacheService: PerformanceCacheService;
    let mockCoverage: FileCoverage;

    beforeEach(() => {
        cacheService = new PerformanceCacheService();
        mockCoverage = {
            filePath: 'src/test.ts',
            lines: {
                total: 10,
                covered: 8,
                percentage: 80,
                details: [
                    { line: 1, count: 1, covered: true },
                    { line: 2, count: 0, covered: false },
                ],
            },
            functions: { total: 3, covered: 3, percentage: 100 },
            branches: { total: 4, covered: 2, percentage: 50 },
            statements: { total: 12, covered: 10, percentage: 83 },
        };
    });

    afterEach(() => {
        cacheService.dispose();
    });

    describe('caching operations', () => {
        it('should cache and retrieve coverage data', () => {
            const filePath = 'src/app.component.ts';

            // Initially no cache
            expect(cacheService.getCachedCoverage(filePath)).toBeNull();

            // Set cache
            cacheService.setCachedCoverage(filePath, mockCoverage);

            // Should retrieve from cache
            const cached = cacheService.getCachedCoverage(filePath);
            expect(cached).toEqual(mockCoverage);
        });

        it('should normalize file paths for consistent caching', () => {
            const windowsPath = 'src\\components\\Button.tsx';
            const unixPath = 'src/components/Button.tsx';

            cacheService.setCachedCoverage(windowsPath, mockCoverage);

            // Should retrieve with normalized path
            const cached = cacheService.getCachedCoverage(unixPath);
            expect(cached).toEqual(mockCoverage);
        });

        it('should handle case-insensitive file paths', () => {
            const upperPath = 'SRC/APP.COMPONENT.TS';
            const lowerPath = 'src/app.component.ts';

            cacheService.setCachedCoverage(upperPath, mockCoverage);

            const cached = cacheService.getCachedCoverage(lowerPath);
            expect(cached).toEqual(mockCoverage);
        });

        it('should return null for non-existent cache entries', () => {
            const result = cacheService.getCachedCoverage('non-existent-file.ts');
            expect(result).toBeNull();
        });
    });

    describe('bulk cache operations', () => {
        it('should set coverage data for multiple files', () => {
            const coverageMap = new Map<string, FileCoverage>();
            coverageMap.set('src/file1.ts', mockCoverage);
            coverageMap.set('src/file2.ts', { ...mockCoverage, filePath: 'src/file2.ts' });

            cacheService.setCoverageData(coverageMap);

            expect(cacheService.getCachedCoverage('src/file1.ts')).toEqual(mockCoverage);
            expect(cacheService.getCachedCoverage('src/file2.ts')).toBeDefined();
        });

        it('should clear existing cache when setting new data', () => {
            // Set initial cache
            cacheService.setCachedCoverage('src/old.ts', mockCoverage);

            // Set new bulk data
            const newMap = new Map<string, FileCoverage>();
            newMap.set('src/new.ts', mockCoverage);
            cacheService.setCoverageData(newMap);

            // Old cache should be cleared
            expect(cacheService.getCachedCoverage('src/old.ts')).toBeNull();
            expect(cacheService.getCachedCoverage('src/new.ts')).toEqual(mockCoverage);
        });
    });

    describe('cache invalidation', () => {
        beforeEach(() => {
            cacheService.setCachedCoverage('src/test1.ts', mockCoverage);
            cacheService.setCachedCoverage('src/test2.ts', mockCoverage);
        });

        it('should invalidate entire cache', () => {
            cacheService.invalidateCache();

            expect(cacheService.getCachedCoverage('src/test1.ts')).toBeNull();
            expect(cacheService.getCachedCoverage('src/test2.ts')).toBeNull();
        });

        it('should invalidate specific file cache', () => {
            cacheService.invalidateFileCache('src/test1.ts');

            expect(cacheService.getCachedCoverage('src/test1.ts')).toBeNull();
            expect(cacheService.getCachedCoverage('src/test2.ts')).toEqual(mockCoverage);
        });
    });

    describe('debouncing', () => {
        it('should debounce function calls', done => {
            let callCount = 0;
            const testFunction = () => {
                callCount++;
            };

            const debouncedFunction = cacheService.debounce(testFunction, 50);

            // Call multiple times rapidly
            debouncedFunction();
            debouncedFunction();
            debouncedFunction();

            // Should not have been called yet
            expect(callCount).toBe(0);

            // Wait for debounce delay
            setTimeout(() => {
                expect(callCount).toBe(1);
                done();
            }, 100);
        });

        it('should reset debounce timer on subsequent calls', done => {
            let callCount = 0;
            const testFunction = () => {
                callCount++;
            };

            const debouncedFunction = cacheService.debounce(testFunction, 50);

            debouncedFunction();

            setTimeout(() => {
                debouncedFunction(); // Reset timer
            }, 25);

            setTimeout(() => {
                expect(callCount).toBe(0); // Should still be waiting
            }, 60);

            setTimeout(() => {
                expect(callCount).toBe(1); // Should have been called once
                done();
            }, 100);
        });

        it('should handle function arguments correctly', done => {
            let receivedArgs: any[] = [];
            const testFunction = (...args: any[]) => {
                receivedArgs = args;
            };

            const debouncedFunction = cacheService.debounce(testFunction, 50);

            debouncedFunction('arg1', 'arg2', 123);

            setTimeout(() => {
                expect(receivedArgs).toEqual(['arg1', 'arg2', 123]);
                done();
            }, 100);
        });
    });

    describe('cache statistics', () => {
        it('should provide accurate cache statistics', () => {
            cacheService.setCachedCoverage('src/file1.ts', mockCoverage);
            cacheService.setCachedCoverage('src/file2.ts', mockCoverage);

            const stats = cacheService.getCacheStats();

            expect(stats.size).toBe(2);
            expect(stats.lastRefresh).toBeInstanceOf(Date);
            expect(stats.isValid).toBe(true);
            expect(stats.memoryUsage).toBeGreaterThan(0);
        });

        it('should calculate memory usage estimation', () => {
            const largeCoverage = {
                ...mockCoverage,
                lines: {
                    ...mockCoverage.lines,
                    details: Array.from({ length: 100 }, (_, i) => ({
                        line: i + 1,
                        count: i % 2,
                        covered: i % 2 === 1,
                    })),
                },
            };

            cacheService.setCachedCoverage('src/large-file.ts', largeCoverage);

            const stats = cacheService.getCacheStats();
            expect(stats.memoryUsage).toBeGreaterThan(1000); // Should account for line details
        });
    });

    describe('cache optimization', () => {
        it('should optimize cache when size exceeds limit', () => {
            // Fill cache beyond limit (assuming limit is 1000)
            for (let i = 0; i < 1100; i++) {
                cacheService.setCachedCoverage(`src/file${i}.ts`, mockCoverage);
            }

            const statsBefore = cacheService.getCacheStats();
            expect(statsBefore.size).toBe(1100);

            cacheService.optimizeCache();

            const statsAfter = cacheService.getCacheStats();
            expect(statsAfter.size).toBeLessThanOrEqual(1000);
        });

        it('should not optimize cache when under limit', () => {
            cacheService.setCachedCoverage('src/file1.ts', mockCoverage);
            cacheService.setCachedCoverage('src/file2.ts', mockCoverage);

            const statsBefore = cacheService.getCacheStats();
            cacheService.optimizeCache();
            const statsAfter = cacheService.getCacheStats();

            expect(statsAfter.size).toBe(statsBefore.size);
        });
    });

    describe('cache validity', () => {
        it('should consider cache valid within duration', () => {
            const coverageMap = new Map<string, FileCoverage>();
            coverageMap.set('src/test.ts', mockCoverage);
            cacheService.setCoverageData(coverageMap);

            const stats = cacheService.getCacheStats();
            expect(stats.isValid).toBe(true);
        });

        it('should return cached data when valid', () => {
            const coverageMap = new Map<string, FileCoverage>();
            coverageMap.set('src/test.ts', mockCoverage);
            cacheService.setCoverageData(coverageMap);

            const cached = cacheService.getCachedCoverage('src/test.ts');
            expect(cached).toEqual(mockCoverage);
        });
    });

    describe('disposal', () => {
        it('should clean up resources on disposal', () => {
            cacheService.setCachedCoverage('src/test.ts', mockCoverage);

            cacheService.dispose();

            const stats = cacheService.getCacheStats();
            expect(stats.size).toBe(0);
        });

        it('should clear debounce timers on disposal', () => {
            const testFunction = jest.fn();
            const debouncedFunction = cacheService.debounce(testFunction, 100);

            debouncedFunction();
            cacheService.dispose();

            // Wait longer than debounce delay
            setTimeout(() => {
                expect(testFunction).not.toHaveBeenCalled();
            }, 150);
        });
    });
});
