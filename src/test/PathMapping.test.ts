import * as path from 'path';

describe('Path Mapping Logic', () => {
    describe('path normalization', () => {
        const normalizePath = (filePath: string): string => {
            return path.normalize(filePath).replace(/\\/g, '/').toLowerCase();
        };

        it('should normalize Windows paths to Unix format', () => {
            const windowsPath = 'src\\components\\Button.tsx';
            const normalized = normalizePath(windowsPath);
            expect(normalized).toBe('src/components/button.tsx');
        });

        it('should handle mixed path separators', () => {
            const mixedPath = 'src/components\\utils/helper.ts';
            const normalized = normalizePath(mixedPath);
            expect(normalized).toBe('src/components/utils/helper.ts');
        });

        it('should handle absolute paths', () => {
            const absolutePath = '/Users/dev/project/src/app.ts';
            const normalized = normalizePath(absolutePath);
            expect(normalized).toBe('/users/dev/project/src/app.ts');
        });

        it('should handle relative paths with dots', () => {
            const relativePath = './src/../src/app.ts';
            const normalized = normalizePath(relativePath);
            expect(normalized).toBe('src/app.ts');
        });

        it('should handle empty and root paths', () => {
            expect(normalizePath('')).toBe('.');
            expect(normalizePath('/')).toBe('/');
            expect(normalizePath('.')).toBe('.');
        });
    });

    describe('coverage file path matching', () => {
        const findMatchingCoverage = (
            targetPath: string,
            coverageFiles: Map<string, any>
        ): any | null => {
            const normalizePath = (filePath: string): string => {
                return path.normalize(filePath).replace(/\\/g, '/').toLowerCase();
            };

            const normalizedTarget = normalizePath(targetPath);

            // Try exact match first
            if (coverageFiles.has(normalizedTarget)) {
                return coverageFiles.get(normalizedTarget);
            }

            // Try relative path matching
            const targetBasename = path.basename(normalizedTarget);
            for (const [filePath, coverage] of coverageFiles) {
                if (path.basename(filePath) === targetBasename) {
                    return coverage;
                }
            }

            // Try partial path matching (last two segments)
            const targetSegments = normalizedTarget.split('/');
            if (targetSegments.length >= 2) {
                const targetSuffix = targetSegments.slice(-2).join('/');
                for (const [filePath] of coverageFiles) {
                    const segments = filePath.split('/');
                    if (segments.length >= 2) {
                        const suffix = segments.slice(-2).join('/');
                        if (suffix === targetSuffix) {
                            return coverageFiles.get(filePath);
                        }
                    }
                }
            }

            return null;
        };

        it('should match exact file paths', () => {
            const coverageFiles = new Map([
                ['src/app.component.ts', { coverage: 85 }],
                ['src/app.service.ts', { coverage: 90 }],
            ]);

            const result = findMatchingCoverage('src/app.component.ts', coverageFiles);
            expect(result).toEqual({ coverage: 85 });
        });

        it('should match files by basename when exact path fails', () => {
            const coverageFiles = new Map([
                ['project/src/components/button.tsx', { coverage: 75 }],
            ]);

            const result = findMatchingCoverage('/different/path/button.tsx', coverageFiles);
            expect(result).toEqual({ coverage: 75 });
        });

        it('should match files by partial path (last two segments)', () => {
            const coverageFiles = new Map([
                ['project/src/components/button.tsx', { coverage: 75 }],
            ]);

            const result = findMatchingCoverage('/workspace/components/button.tsx', coverageFiles);
            expect(result).toEqual({ coverage: 75 });
        });

        it('should handle case-insensitive matching', () => {
            const coverageFiles = new Map([['src/app.component.ts', { coverage: 85 }]]);

            const result = findMatchingCoverage('SRC/APP.COMPONENT.TS', coverageFiles);
            expect(result).toEqual({ coverage: 85 });
        });

        it('should handle Windows vs Unix path separators', () => {
            const coverageFiles = new Map([['src/components/button.tsx', { coverage: 75 }]]);

            const result = findMatchingCoverage('src\\components\\button.tsx', coverageFiles);
            expect(result).toEqual({ coverage: 75 });
        });

        it('should return null when no match is found', () => {
            const coverageFiles = new Map([['src/app.component.ts', { coverage: 85 }]]);

            const result = findMatchingCoverage('src/non-existent.ts', coverageFiles);
            expect(result).toBeNull();
        });

        it('should prioritize exact matches over basename matches', () => {
            const coverageFiles = new Map([
                ['src/components/button.tsx', { coverage: 75 }],
                ['src/utils/button.tsx', { coverage: 60 }],
            ]);

            // Exact match should win
            const result1 = findMatchingCoverage('src/components/button.tsx', coverageFiles);
            expect(result1).toEqual({ coverage: 75 });

            // Basename match when exact fails
            const result2 = findMatchingCoverage('different/path/button.tsx', coverageFiles);
            expect(result2).toEqual({ coverage: 75 }); // First match found
        });
    });

    describe('workspace relative path resolution', () => {
        const resolveWorkspaceRelativePath = (filePath: string, workspaceRoot: string): string => {
            const normalizedFile = path.normalize(filePath);
            const normalizedRoot = path.normalize(workspaceRoot);

            if (normalizedFile.startsWith(normalizedRoot)) {
                return path.relative(normalizedRoot, normalizedFile).replace(/\\/g, '/');
            }

            return normalizedFile.replace(/\\/g, '/');
        };

        it('should resolve absolute paths to workspace relative', () => {
            const workspaceRoot = '/Users/dev/project';
            const filePath = '/Users/dev/project/src/app.component.ts';

            const result = resolveWorkspaceRelativePath(filePath, workspaceRoot);
            expect(result).toBe('src/app.component.ts');
        });

        it('should handle Windows paths', () => {
            const workspaceRoot = 'C:\\Users\\dev\\project';
            const filePath = 'C:\\Users\\dev\\project\\src\\app.component.ts';

            const result = resolveWorkspaceRelativePath(filePath, workspaceRoot);
            expect(result).toBe('src/app.component.ts');
        });

        it('should return original path when not in workspace', () => {
            const workspaceRoot = '/Users/dev/project';
            const filePath = '/Users/dev/other-project/src/app.ts';

            const result = resolveWorkspaceRelativePath(filePath, workspaceRoot);
            expect(result).toBe('/Users/dev/other-project/src/app.ts');
        });

        it('should handle relative paths', () => {
            const workspaceRoot = '/Users/dev/project';
            const filePath = 'src/app.component.ts';

            const result = resolveWorkspaceRelativePath(filePath, workspaceRoot);
            expect(result).toBe('src/app.component.ts');
        });
    });

    describe('coverage file path extraction', () => {
        const extractFilePathFromCoverageKey = (coverageKey: string): string => {
            // Handle different coverage file formats
            if (coverageKey.startsWith('file://')) {
                // V8 coverage format
                return coverageKey.replace('file://', '').replace(/^\/+/, '');
            }

            if (coverageKey.startsWith('/')) {
                // Absolute path - make relative
                const segments = coverageKey.split('/');
                const srcIndex = segments.indexOf('src');
                if (srcIndex !== -1) {
                    return segments.slice(srcIndex).join('/');
                }
                return coverageKey.substring(1); // Remove leading slash
            }

            return coverageKey;
        };

        it('should extract path from V8 coverage file URLs', () => {
            const v8Path = 'file:///src/app.component.ts';
            const result = extractFilePathFromCoverageKey(v8Path);
            expect(result).toBe('src/app.component.ts');
        });

        it('should handle absolute paths by finding src directory', () => {
            const absolutePath = '/Users/dev/project/src/components/button.tsx';
            const result = extractFilePathFromCoverageKey(absolutePath);
            expect(result).toBe('src/components/button.tsx');
        });

        it('should handle absolute paths without src directory', () => {
            const absolutePath = '/Users/dev/project/lib/utils.ts';
            const result = extractFilePathFromCoverageKey(absolutePath);
            expect(result).toBe('Users/dev/project/lib/utils.ts');
        });

        it('should return relative paths unchanged', () => {
            const relativePath = 'src/app.service.ts';
            const result = extractFilePathFromCoverageKey(relativePath);
            expect(result).toBe('src/app.service.ts');
        });

        it('should handle Windows file URLs', () => {
            const windowsV8Path = 'file:///C:/project/src/app.ts';
            const result = extractFilePathFromCoverageKey(windowsV8Path);
            expect(result).toBe('C:/project/src/app.ts');
        });
    });
});
