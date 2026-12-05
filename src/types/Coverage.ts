import type * as vscode from 'vscode';

export interface FileCoverage {
    filePath: string;
    lines: LineCoverage;
    functions: FunctionCoverage;
    branches: BranchCoverage;
    statements: StatementCoverage;
}

export interface LineCoverage {
    total: number;
    covered: number;
    percentage: number;
    /**
     * Per-line execution details. Empty when the coverage report only exposes
     * aggregated metrics (e.g. `coverage-summary.json`).
     */
    details: LineDetail[];
}

export interface LineDetail {
    line: number;
    count: number;
    covered: boolean;
}

export interface FunctionCoverage {
    total: number;
    covered: number;
    percentage: number;
}

export interface BranchCoverage {
    total: number;
    covered: number;
    percentage: number;
}

export interface StatementCoverage {
    total: number;
    covered: number;
    percentage: number;
}

export interface CoverageReport {
    files: Map<string, FileCoverage>;
    timestamp: Date;
    projectType: ProjectType;
    testFramework: TestFramework;
    frameworkDetection: FrameworkDetectionResult;
}

export enum ProjectType {
    Angular = 'angular',
    React = 'react',
    Vue = 'vue',
    Node = 'node',
    Unknown = 'unknown',
}

export enum TestFramework {
    Jest = 'Jest',
    Vitest = 'Vitest',
    Karma = 'Karma',
    Jasmine = 'Jasmine',
    Mocha = 'Mocha',
    Unknown = 'Unknown',
}

export interface FrameworkDetectionResult {
    projectType: ProjectType;
    testFramework: TestFramework;
    confidence: number; // 0-100
    detectedFrom: string[]; // Sources of detection (e.g., 'package.json', 'angular.json')
}

export interface CoverageConfig {
    coverageFiles: string[];
    preferredMetric: 'lines' | 'functions' | 'branches' | 'statements';
    thresholds: {
        red: number;
        yellow: number;
    };
    refreshOnSave: boolean;
    showInStatusBar: boolean;
    runTestsCommand: string;
    gutterDecorations: boolean;
    autoDetectFramework: boolean;
}

export interface CoverageThresholds {
    red: number;
    yellow: number;
}

export enum CoverageMetric {
    Lines = 'lines',
    Functions = 'functions',
    Branches = 'branches',
    Statements = 'statements',
}
export interface CoverageDecorationOptions {
    enabled: boolean;
    maxLines: number;
    debounceMs: number;
}

export interface EditorCoverageInfo {
    editor: vscode.TextEditor;
    coverage: FileCoverage;
    decorations: vscode.TextEditorDecorationType[];
    lastUpdate: number;
}

export interface PerformanceCache {
    coverageData: Map<string, FileCoverage>;
    lastRefresh: number;
    debounceTimer?: NodeJS.Timeout;
}
