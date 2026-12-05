import { exec } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import type { ConfigurationService } from '../services/ConfigurationService';
import type { FrameworkDetectionService } from '../services/FrameworkDetectionService';
import type { LoggingService } from '../services/LoggingService';
import { RealTimeCoverageExecutor } from '../services/RealTimeCoverageExecutor';
import { ProjectType, TestFramework } from '../types/Coverage';

jest.mock('child_process', () => ({
    exec: jest.fn(),
}));

const mockedExec = exec as unknown as jest.Mock;

function createLoggingService(): LoggingService {
    return {
        error: jest.fn(),
        failure: jest.fn(),
        warn: jest.fn(),
        info: jest.fn(),
        debug: jest.fn(),
    } as unknown as LoggingService;
}

function createConfigService(runTestsCommand = ''): ConfigurationService {
    return {
        getRunTestsCommand: () => runTestsCommand,
    } as unknown as ConfigurationService;
}

function createFrameworkDetection(framework: TestFramework): FrameworkDetectionService {
    return {
        detectFramework: jest.fn(async () => ({
            projectType: ProjectType.Node,
            testFramework: framework,
            confidence: 70,
            detectedFrom: ['package.json'],
        })),
    } as unknown as FrameworkDetectionService;
}

function createExecutor(
    framework: TestFramework = TestFramework.Jest,
    runTestsCommand = ''
): RealTimeCoverageExecutor {
    return new RealTimeCoverageExecutor(
        createLoggingService(),
        createConfigService(runTestsCommand),
        createFrameworkDetection(framework)
    );
}

/** Records the command passed to `exec` and answers it with the given output. */
function respondWith(stdout: string, stderr = '') {
    mockedExec.mockImplementation((_command: string, _options: unknown, callback: any) => {
        callback(null, { stdout, stderr });
        return {} as never;
    });
}

/** Makes the mocked test command fail, the way a real failing suite would. */
function respondWithFailure(message = 'command failed') {
    mockedExec.mockImplementation((_command: string, _options: unknown, callback: any) => {
        callback(Object.assign(new Error(message), { code: 1 }), { stdout: '', stderr: '' });
        return {} as never;
    });
}

describe('RealTimeCoverageExecutor', () => {
    let workspaceRoot: string;
    let sourceFile: string;
    let folder: vscode.WorkspaceFolder;

    beforeEach(() => {
        jest.clearAllMocks();
        jest.useFakeTimers();

        workspaceRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'fci-executor-'));
        sourceFile = path.join(workspaceRoot, 'src', 'app.ts');
        fs.mkdirSync(path.dirname(sourceFile), { recursive: true });
        fs.writeFileSync(sourceFile, 'export const value = 1;\n', 'utf8');
        fs.writeFileSync(
            path.join(workspaceRoot, 'package.json'),
            JSON.stringify({ scripts: { test: 'jest' } }),
            'utf8'
        );

        folder = {
            uri: {
                fsPath: workspaceRoot,
                scheme: 'file',
                toString: () => `file://${workspaceRoot}`,
            },
            name: 'workspace',
            index: 0,
        } as unknown as vscode.WorkspaceFolder;

        (vscode.workspace.getWorkspaceFolder as jest.Mock).mockReturnValue(folder);
    });

    afterEach(() => {
        jest.useRealTimers();
        fs.rmSync(workspaceRoot, { recursive: true, force: true });
    });

    /** The executor debounces by 2 s, so the timer has to be advanced before awaiting. */
    async function runCoverage(
        executor: RealTimeCoverageExecutor,
        filePath = sourceFile,
        trigger: 'open' | 'change' = 'open'
    ) {
        const pending = executor.executeCoverageForFile(filePath, trigger);
        await jest.advanceTimersByTimeAsync(2100);
        return pending;
    }

    it('runs Jest for the related test file', async () => {
        fs.writeFileSync(path.join(workspaceRoot, 'src', 'app.test.ts'), 'test("x", () => {});');
        respondWith('Tests: 0 failed, 1 passed, 1 total');

        const executor = createExecutor();
        const result = await runCoverage(executor);

        const command = mockedExec.mock.calls[0][0] as string;
        expect(command).toContain('npx jest');
        expect(command).toContain(path.join('src', 'app.test.ts'));
        expect(command).toContain('--coverageReporters=json-summary');
        expect(result.testsPassed).toBe(true);

        executor.dispose();
    });

    it('falls back to --findRelatedTests when no test file exists', async () => {
        respondWith('No tests found');

        const executor = createExecutor();
        await runCoverage(executor);

        expect(mockedExec.mock.calls[0][0]).toContain('--findRelatedTests');
        executor.dispose();
    });

    it('builds a Vitest command for Vitest projects', async () => {
        respondWith('Test Files  1 passed (1)');

        const executor = createExecutor(TestFramework.Vitest);
        await runCoverage(executor);

        const command = mockedExec.mock.calls[0][0] as string;
        expect(command).toContain('npx vitest run');
        expect(command).toContain('--coverage.reporter=json-summary');
        executor.dispose();
    });

    it('substitutes the file placeholder in the configured command', async () => {
        respondWith('ok');

        // biome-ignore lint/suspicious/noTemplateCurlyInString: the placeholder is the input under test
        const executor = createExecutor(TestFramework.Jest, 'npm run test:coverage -- ${file}');
        await runCoverage(executor);

        expect(mockedExec.mock.calls[0][0]).toBe(
            `npm run test:coverage -- ${path.join('src', 'app.ts')}`
        );
        executor.dispose();
    });

    it('refuses to run for Karma, which cannot target a single file', async () => {
        const executor = createExecutor(TestFramework.Karma);
        const result = await runCoverage(executor);

        expect(mockedExec).not.toHaveBeenCalled();
        expect(result.success).toBe(false);
        expect(result.error).toContain('No suitable coverage command');
        executor.dispose();
    });

    it('skips declaration files without invoking a test runner', async () => {
        const declarationFile = path.join(workspaceRoot, 'src', 'types.d.ts');
        fs.writeFileSync(declarationFile, 'export declare const x: number;\n');

        const executor = createExecutor(TestFramework.Jest, 'npm test');
        const result = await runCoverage(executor, declarationFile);

        expect(mockedExec).not.toHaveBeenCalled();
        expect(result.error).toContain('declaration files');
        executor.dispose();
    });

    it('reports failure when the test command exits with an error', async () => {
        respondWithFailure();

        const executor = createExecutor(TestFramework.Jest, 'npm test');
        const result = await runCoverage(executor);

        expect(result.success).toBe(false);
        expect(result.coverage).toBeNull();
        expect(result.executionTime).toBeGreaterThanOrEqual(0);
        executor.dispose();
    });

    it('debounces rapid requests for the same file into a single run', async () => {
        respondWith('ok');

        const executor = createExecutor(TestFramework.Jest, 'npm test');

        const first = executor.executeCoverageForFile(sourceFile, 'change');
        const second = executor.executeCoverageForFile(sourceFile, 'change');
        await jest.advanceTimersByTimeAsync(2100);
        await Promise.all([first, second]);

        expect(mockedExec).toHaveBeenCalledTimes(1);
        executor.dispose();
    });

    it('cancels pending work and clears timers on dispose', async () => {
        respondWith('ok');

        const executor = createExecutor(TestFramework.Jest, 'npm test');

        executor.executeCoverageForFile(sourceFile, 'change');
        executor.cancelExecution(sourceFile);
        await jest.advanceTimersByTimeAsync(2100);

        expect(mockedExec).not.toHaveBeenCalled();
        expect(() => executor.dispose()).not.toThrow();
    });
});
