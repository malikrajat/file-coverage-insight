import * as fs from 'fs';
import * as path from 'path';
import type * as vscode from 'vscode';
import { type FrameworkDetectionResult, ProjectType, TestFramework } from '../types/Coverage';
import type { LoggingService } from './LoggingService';

export class FrameworkDetectionService {
    private detectionCache = new Map<
        string,
        { result: FrameworkDetectionResult; timestamp: number }
    >();
    private readonly CACHE_DURATION_MS = 60000; // 1 minute

    constructor(private loggingService?: LoggingService) {}

    public async detectFramework(
        workspaceFolder: vscode.WorkspaceFolder
    ): Promise<FrameworkDetectionResult> {
        const cacheKey = workspaceFolder.uri.fsPath;
        const cached = this.detectionCache.get(cacheKey);

        if (cached && this.isCacheValid(cached.timestamp)) {
            this.loggingService?.debug(
                `Using cached framework detection for ${workspaceFolder.name}`
            );
            return cached.result;
        }

        try {
            this.loggingService?.info(`Detecting framework for workspace: ${workspaceFolder.name}`);
            const result = await this.performDetection(workspaceFolder);

            // Cache the result
            this.detectionCache.set(cacheKey, { result, timestamp: Date.now() });

            this.loggingService?.info(
                `Framework detection completed: ${result.testFramework} (${result.projectType}) - Confidence: ${result.confidence}%`
            );
            return result;
        } catch (error) {
            this.loggingService?.error('Framework detection failed', error);
            return this.createUnknownResult();
        }
    }

    private async performDetection(
        workspaceFolder: vscode.WorkspaceFolder
    ): Promise<FrameworkDetectionResult> {
        const detectedFrom: string[] = [];
        let projectType = ProjectType.Unknown;
        let testFramework = TestFramework.Unknown;
        let confidence = 0;

        // Check package.json
        const packageJsonResult = await this.detectFromPackageJson(workspaceFolder);
        if (packageJsonResult) {
            projectType = packageJsonResult.projectType;
            testFramework = packageJsonResult.testFramework;
            confidence = Math.max(confidence, packageJsonResult.confidence);
            detectedFrom.push(...packageJsonResult.detectedFrom);
        }

        // Check for Angular-specific files
        const angularResult = await this.detectAngular(workspaceFolder);
        if (angularResult) {
            if (projectType === ProjectType.Unknown) {
                projectType = angularResult.projectType;
                confidence = Math.max(confidence, angularResult.confidence);
            } else if (projectType === angularResult.projectType) {
                // package.json and angular.json agree - strengthen the result
                confidence += 10;
            }
            detectedFrom.push(...angularResult.detectedFrom);
        }

        // Check for Vue-specific files
        const vueResult = await this.detectVue(workspaceFolder);
        if (vueResult) {
            if (projectType === ProjectType.Unknown) {
                projectType = vueResult.projectType;
                confidence = Math.max(confidence, vueResult.confidence);
            } else if (projectType === vueResult.projectType) {
                confidence += 10;
            }

            if (
                testFramework === TestFramework.Unknown &&
                vueResult.testFramework !== TestFramework.Unknown
            ) {
                testFramework = vueResult.testFramework;
            }

            detectedFrom.push(...vueResult.detectedFrom);
        }

        // Check for configuration files
        const configResult = await this.detectFromConfigFiles(workspaceFolder);
        if (configResult) {
            if (testFramework === TestFramework.Unknown) {
                testFramework = configResult.testFramework;
                confidence = Math.max(confidence, configResult.confidence);
            } else if (testFramework === configResult.testFramework) {
                // Config file confirms the framework detected from package.json
                confidence += 10;
            }
            detectedFrom.push(...configResult.detectedFrom);
        }

        return {
            projectType,
            testFramework,
            confidence: Math.min(confidence, 100),
            detectedFrom: [...new Set(detectedFrom)], // Remove duplicates
        };
    }

    private async detectFromPackageJson(
        workspaceFolder: vscode.WorkspaceFolder
    ): Promise<FrameworkDetectionResult | null> {
        try {
            const packageJsonPath = path.join(workspaceFolder.uri.fsPath, 'package.json');
            await fs.promises.stat(packageJsonPath);

            const content = await fs.promises.readFile(packageJsonPath, 'utf8');
            const packageJson = JSON.parse(content);

            const dependencies = {
                ...packageJson.dependencies,
                ...packageJson.devDependencies,
            };

            const scripts = packageJson.scripts || {};

            let projectType = ProjectType.Unknown;
            let testFramework = TestFramework.Unknown;
            let confidence = 0;
            const detectedFrom = ['package.json'];

            // Detect project type
            if (dependencies['@angular/core']) {
                projectType = ProjectType.Angular;
                confidence += 30;
            } else if (dependencies['react']) {
                projectType = ProjectType.React;
                confidence += 30;
            } else if (dependencies['vue']) {
                projectType = ProjectType.Vue;
                confidence += 30;
            } else {
                projectType = ProjectType.Node;
                confidence += 10;
            }

            // Detect test framework
            if (dependencies['jest']) {
                testFramework = TestFramework.Jest;
                confidence += 40;
            } else if (dependencies['vitest']) {
                testFramework = TestFramework.Vitest;
                confidence += 40;
            } else if (dependencies['karma'] || dependencies['karma-core']) {
                testFramework = TestFramework.Karma;
                confidence += 35;
            } else if (dependencies['jasmine'] || dependencies['jasmine-core']) {
                testFramework = TestFramework.Jasmine;
                confidence += 30;
            } else if (dependencies['mocha']) {
                testFramework = TestFramework.Mocha;
                confidence += 30;
            }

            // Check scripts for additional clues
            const testScript = scripts.test || '';
            const coverageScript = scripts.coverage || scripts['test:coverage'] || '';

            const scriptsCombined = `${testScript} ${coverageScript}`.toLowerCase();
            const scriptFramework = this.detectFrameworkFromScript(scriptsCombined);

            if (scriptFramework !== TestFramework.Unknown) {
                if (testFramework === TestFramework.Unknown) {
                    // The scripts are the only evidence available
                    testFramework = scriptFramework;
                    confidence += scriptFramework === TestFramework.Karma ? 15 : 20;
                } else if (scriptFramework === testFramework) {
                    // Dependencies and scripts agree - raise the confidence
                    confidence += 10;
                }
            }

            return {
                projectType,
                testFramework,
                confidence: Math.min(confidence, 100),
                detectedFrom,
            };
        } catch (error) {
            this.loggingService?.debug('No package.json found or failed to parse', error);
            return null;
        }
    }

    private detectFrameworkFromScript(script: string): TestFramework {
        if (!script) {
            return TestFramework.Unknown;
        }

        if (script.includes('jest')) {
            return TestFramework.Jest;
        }
        if (script.includes('vitest')) {
            return TestFramework.Vitest;
        }
        if (script.includes('karma') || script.includes('ng test')) {
            return TestFramework.Karma;
        }
        if (script.includes('jasmine')) {
            return TestFramework.Jasmine;
        }
        if (script.includes('mocha')) {
            return TestFramework.Mocha;
        }

        return TestFramework.Unknown;
    }

    private async detectAngular(
        workspaceFolder: vscode.WorkspaceFolder
    ): Promise<FrameworkDetectionResult | null> {
        try {
            const angularJsonPath = path.join(workspaceFolder.uri.fsPath, 'angular.json');
            await fs.promises.stat(angularJsonPath);

            const content = await fs.promises.readFile(angularJsonPath, 'utf8');
            const angularJson = JSON.parse(content);

            // Check if it's a valid Angular project
            if (angularJson.projects && typeof angularJson.projects === 'object') {
                return {
                    projectType: ProjectType.Angular,
                    testFramework: TestFramework.Karma, // Angular default
                    confidence: 50,
                    detectedFrom: ['angular.json'],
                };
            }
        } catch (error) {
            this.loggingService?.debug('No angular.json found', error);
        }
        return null;
    }

    private async detectVue(
        workspaceFolder: vscode.WorkspaceFolder
    ): Promise<FrameworkDetectionResult | null> {
        try {
            const vueConfigPath = path.join(workspaceFolder.uri.fsPath, 'vue.config.js');
            await fs.promises.stat(vueConfigPath);

            return {
                projectType: ProjectType.Vue,
                testFramework: TestFramework.Unknown,
                confidence: 30,
                detectedFrom: ['vue.config.js'],
            };
        } catch (_error) {
            // Try vite.config.js for Vue 3 projects
            try {
                const viteConfigPath = path.join(workspaceFolder.uri.fsPath, 'vite.config.js');
                await fs.promises.stat(viteConfigPath);

                return {
                    projectType: ProjectType.Vue,
                    testFramework: TestFramework.Vitest,
                    confidence: 35,
                    detectedFrom: ['vite.config.js'],
                };
            } catch {
                this.loggingService?.debug('No Vue config files found');
            }
        }
        return null;
    }

    private async detectFromConfigFiles(
        workspaceFolder: vscode.WorkspaceFolder
    ): Promise<FrameworkDetectionResult | null> {
        const configFiles = [
            { file: 'jest.config.js', framework: TestFramework.Jest, confidence: 40 },
            { file: 'jest.config.json', framework: TestFramework.Jest, confidence: 40 },
            { file: 'vitest.config.js', framework: TestFramework.Vitest, confidence: 40 },
            { file: 'vitest.config.ts', framework: TestFramework.Vitest, confidence: 40 },
            { file: 'karma.conf.js', framework: TestFramework.Karma, confidence: 35 },
            { file: 'jasmine.json', framework: TestFramework.Jasmine, confidence: 30 },
            { file: 'mocha.opts', framework: TestFramework.Mocha, confidence: 25 },
        ];

        for (const config of configFiles) {
            try {
                const configPath = path.join(workspaceFolder.uri.fsPath, config.file);
                await fs.promises.stat(configPath);

                return {
                    projectType: ProjectType.Unknown,
                    testFramework: config.framework,
                    confidence: config.confidence,
                    detectedFrom: [config.file],
                };
            } catch {
                // Continue to next config file
            }
        }

        return null;
    }

    private createUnknownResult(): FrameworkDetectionResult {
        return {
            projectType: ProjectType.Unknown,
            testFramework: TestFramework.Unknown,
            confidence: 0,
            detectedFrom: [],
        };
    }

    private isCacheValid(timestamp: number): boolean {
        // Cached entries expire so that changes to package.json or config files are
        // picked up without restarting the extension.
        return Date.now() - timestamp < this.CACHE_DURATION_MS;
    }

    public clearCache(): void {
        this.detectionCache.clear();
        this.loggingService?.info('Framework detection cache cleared');
    }

    public getCacheStats(): { size: number; entries: string[] } {
        return {
            size: this.detectionCache.size,
            entries: Array.from(this.detectionCache.keys()),
        };
    }

    public getFrameworkDisplayName(framework: TestFramework): string {
        switch (framework) {
            case TestFramework.Jest:
                return 'Jest';
            case TestFramework.Vitest:
                return 'Vitest';
            case TestFramework.Karma:
                return 'Karma';
            case TestFramework.Jasmine:
                return 'Jasmine';
            case TestFramework.Mocha:
                return 'Mocha';
            default:
                return 'Unknown';
        }
    }

    public getProjectTypeDisplayName(projectType: ProjectType): string {
        switch (projectType) {
            case ProjectType.Angular:
                return 'Angular';
            case ProjectType.React:
                return 'React';
            case ProjectType.Vue:
                return 'Vue';
            case ProjectType.Node:
                return 'Node.js';
            default:
                return 'Unknown';
        }
    }

    /**
     * The command a user should run to generate a coverage report for this project.
     * Used when coverage is missing, so the guidance matches the detected tooling
     * instead of a generic "run your tests" message.
     */
    public getSuggestedCoverageCommand(
        framework: TestFramework,
        projectType: ProjectType = ProjectType.Unknown
    ): string {
        switch (framework) {
            case TestFramework.Jest:
                return 'npx jest --coverage';
            case TestFramework.Vitest:
                return 'npx vitest run --coverage';
            case TestFramework.Karma:
                return projectType === ProjectType.Angular
                    ? 'ng test --code-coverage --watch=false'
                    : 'npx karma start --single-run';
            case TestFramework.Jasmine:
                return 'npx nyc jasmine';
            case TestFramework.Mocha:
                return 'npx nyc mocha';
            default:
                return projectType === ProjectType.Angular
                    ? 'ng test --code-coverage --watch=false'
                    : 'npm test -- --coverage';
        }
    }
}
