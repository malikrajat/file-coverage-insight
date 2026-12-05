import type { FileCoverage, PerformanceCache } from '../types/Coverage';
import type { LoggingService } from './LoggingService';

export class PerformanceCacheService {
    private cache: PerformanceCache = {
        coverageData: new Map(),
        lastRefresh: 0,
        debounceTimer: undefined,
    };

    private readonly CACHE_DURATION_MS = 30000; // 30 seconds
    private readonly DEBOUNCE_MS = 250;

    constructor(private loggingService?: LoggingService) {}

    public getCachedCoverage(filePath: string): FileCoverage | null {
        const normalizedPath = this.normalizePath(filePath);
        const cached = this.cache.coverageData.get(normalizedPath);

        if (cached && this.isCacheValid()) {
            this.loggingService?.debug(`Cache hit for ${filePath}`);
            return cached;
        }

        this.loggingService?.debug(`Cache miss for ${filePath}`);
        return null;
    }

    public setCachedCoverage(filePath: string, coverage: FileCoverage): void {
        const normalizedPath = this.normalizePath(filePath);
        this.cache.coverageData.set(normalizedPath, coverage);
        // Mark the cache as fresh, otherwise entries written individually (for example
        // by the real-time executor) could never be read back.
        this.cache.lastRefresh = Date.now();
        this.loggingService?.debug(`Cached coverage for ${filePath}`);
    }

    public setCoverageData(coverageMap: Map<string, FileCoverage>): void {
        this.cache.coverageData.clear();

        for (const [filePath, coverage] of coverageMap) {
            const normalizedPath = this.normalizePath(filePath);
            this.cache.coverageData.set(normalizedPath, coverage);
        }

        this.cache.lastRefresh = Date.now();
        this.loggingService?.info(`Cached coverage data for ${coverageMap.size} files`);
    }

    public invalidateCache(): void {
        this.cache.coverageData.clear();
        this.cache.lastRefresh = 0;
        this.loggingService?.info('Coverage cache invalidated');
    }

    public invalidateFileCache(filePath: string): void {
        const normalizedPath = this.normalizePath(filePath);
        this.cache.coverageData.delete(normalizedPath);
        this.loggingService?.debug(`Invalidated cache for ${filePath}`);
    }

    public debounce<T extends (...args: any[]) => void>(
        func: T,
        delay: number = this.DEBOUNCE_MS
    ): (...args: Parameters<T>) => void {
        return (...args: Parameters<T>) => {
            if (this.cache.debounceTimer) {
                clearTimeout(this.cache.debounceTimer);
            }

            this.cache.debounceTimer = setTimeout(() => {
                func(...args);
                this.cache.debounceTimer = undefined;
            }, delay);
        };
    }

    public getCacheStats(): {
        size: number;
        lastRefresh: Date;
        isValid: boolean;
        memoryUsage: number;
    } {
        const memoryUsage = this.estimateMemoryUsage();

        return {
            size: this.cache.coverageData.size,
            lastRefresh: new Date(this.cache.lastRefresh),
            isValid: this.isCacheValid(),
            memoryUsage,
        };
    }

    public optimizeCache(): void {
        const maxCacheSize = 1000; // Maximum number of files to cache

        if (this.cache.coverageData.size > maxCacheSize) {
            // Remove oldest entries (simple LRU-like behavior)
            const entries = Array.from(this.cache.coverageData.entries());
            const toRemove = entries.slice(0, entries.length - maxCacheSize);

            for (const [filePath] of toRemove) {
                this.cache.coverageData.delete(filePath);
            }

            this.loggingService?.info(`Optimized cache: removed ${toRemove.length} entries`);
        }
    }

    private isCacheValid(): boolean {
        const now = Date.now();
        return now - this.cache.lastRefresh < this.CACHE_DURATION_MS;
    }

    private estimateMemoryUsage(): number {
        let totalSize = 0;

        for (const [filePath, coverage] of this.cache.coverageData) {
            // Rough estimation of memory usage
            totalSize += filePath.length * 2; // String characters (UTF-16)
            totalSize += 200; // Approximate size of FileCoverage object

            if (coverage.lines.details) {
                totalSize += coverage.lines.details.length * 50; // LineDetail objects
            }
        }

        return totalSize;
    }

    private normalizePath(filePath: string): string {
        return filePath.replace(/\\/g, '/').toLowerCase();
    }

    public dispose(): void {
        if (this.cache.debounceTimer) {
            clearTimeout(this.cache.debounceTimer);
        }
        this.invalidateCache();
    }
}
