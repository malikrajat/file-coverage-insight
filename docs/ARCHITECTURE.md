# Architecture

File Coverage Insight is a read-mostly VS Code extension: it maps coverage reports that
already exist on disk onto the file the user is looking at. This document explains the
runtime flow, the data model and the extension points.

## Design principles

1. **Report-first, framework-second.** Parsing never depends on knowing the test runner;
   it depends on the shape of the report. The framework is only used to explain results
   and to decide whether a command can be executed for a single file.
2. **Never block the editor.** Everything happens off the keystroke path: reads are
   cached for 30 seconds, updates are debounced, and the number of decorated lines is
   capped.
3. **Fail soft.** A malformed report must never break activation. Errors are routed
   through `ErrorHandlingService`, surfaced in the output channel, and the extension
   degrades to "no coverage" for that file.
4. **One presentation path.** Whether coverage came from a report on disk or from a
   freshly executed test run, it flows through the same services.

## Activation

`src/extension.ts` is the entry point referenced by `main` in `package.json`.

```
activate()
├── LoggingService.getInstance()          -> "File Coverage" output channel
├── ErrorHandlingService.getInstance(log)
├── WorkspaceTrustService.getInstance(log)
├── TelemetryService.getInstance(ctx, log) -> opt-in counters in globalState
├── telemetryService.recordActivation()
├── new CoverageManager(context, services)
│   ├── ConfigurationService
│   ├── PerformanceCacheService
│   ├── StatusBarService
│   ├── CoverageProvider          -> CoverageParser + FrameworkDetectionService
│   ├── DecorationService
│   ├── EditorTitleService
│   ├── QuickActionService
│   ├── CoverageHoverProvider
│   ├── RealTimeCoverageExecutor  -> only when enableFileCoverage is true and the
│   │                                project is not an Angular project
│   ├── registerProviders()       -> hover provider for TS/JS/TSX/JSX
│   └── setupEventListeners()     -> editor + configuration events
└── refreshCoverage() when a file is already open
```

All disposables are pushed to `context.subscriptions`; the singletons are released in
`deactivate()`. `LoggingService`, `TelemetryService`, `WorkspaceTrustService` and
`ErrorHandlingService` are intentionally singletons, so they must be safe to call from
any service.

## Data model

Everything is expressed with the types in `src/types/Coverage.ts`:

```
CoverageReport
├── files: Map<string, FileCoverage>   keyed by canonical absolute path
├── timestamp: Date
├── projectType / testFramework        from FrameworkDetectionResult
└── frameworkDetection: FrameworkDetectionResult { projectType, testFramework, confidence, detectedFrom[] }

FileCoverage
├── filePath
├── lines: LineCoverage       { total, covered, percentage, details: LineDetail[] }
├── functions: MetricCoverage { total, covered, percentage }
├── branches: MetricCoverage
└── statements: MetricCoverage

LineDetail { line: number, count: number, covered: boolean }
```

`lines.details` is the only place per-line information lives. It is an array (not a map)
because it is sorted by line number, iterated in full for decorations and searched
linearly on hover. Formats without line data produce an empty array and the UI hides the
line-level parts of the hover.

## Runtime flow

### Opening or editing a file

```
vscode.window.onDidChangeActiveTextEditor
vscode.workspace.onDidOpenTextDocument
vscode.workspace.onDidSaveTextDocument
vscode.workspace.onDidChangeTextDocument   (debounced 250 ms)
        │
        ├── CoverageManager.shouldProcessDocument()
        │     languageId in (typescript, javascript, typescriptreact, javascriptreact)
        │     uri.scheme === 'file' and inside a workspace folder
        │     not .d.ts / *.test.* / *.spec.* / node_modules / excludePatterns
        │
        ├── real-time path (opt-in): RealTimeCoverageExecutor.executeCoverageForFile()
        └── default path: CoverageManager.updateCoverageForDocument()
                │
                ├── PerformanceCacheService.getCachedCoverage()   (30 s TTL)
                ├── CoverageProvider.getCoverageForFile()
                └── StatusBarService / DecorationService / EditorTitleService /
                    CoverageHoverProvider
```

### Reading reports

```
CoverageProvider.refreshCoverage()
├── for each workspace folder
│   ├── findCoverageFiles(folder)        literal path first, fast-glob fallback
│   ├── parseCoverageFile(path)          dispatch by extension + file name
│   │     ├── *coverage-summary.json -> parseCoverageSummaryJson
│   │     ├── *v8-final.json         -> parseV8Coverage
│   │     ├── other *.json           -> parseJsonCoverage (Istanbul)
│   │     ├── *.info                 -> parseLcovCoverage
│   │     └── *.html                 -> parseHtmlCoverage
│   └── canonicalCoveragePath() + mergeCoverageEntry()
└── frameworkDetection.detectFramework(workspaceFolders[0])
```

`mergeCoverageEntry` resolves the "same file, three different path styles" problem: every
report key is canonicalised to an absolute forward-slash path first, so Jest's absolute
paths, LCOV's project-relative paths and V8's `file://` URLs land on the same map entry.
When a file already has an entry that carries line detail and the incoming entry does not
(typically `coverage-summary.json` after `lcov.info`), the richer entry is kept.

### Resolving the open file

`CoverageProvider.findCoverageEntry` tries, in order:

1. exact map hit on the normalised path,
2. case-insensitive canonical comparison,
3. path-suffix comparison (`…/src/a.ts` matches `src/a.ts` and vice versa),
4. same basename as a last resort.

`comparablePath` strips a `file://` scheme and URL-decodes before comparing, which is what
makes V8 reports usable.

## Services

| Service                     | Responsibility                                                                     | Notes                                                                                                  |
| --------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `CoverageManager`           | Owns event wiring and the presentation pipeline                                    | The only class that talks to both providers and UI services                                            |
| `CoverageProvider`          | Report discovery, parsing dispatch, canonicalisation, merging                      | Public API: `refreshCoverage`, `getCoverageForFile`, `getCoverageReport`                               |
| `CoverageParser`            | Pure format parsers, no VS Code dependency                                         | Easiest extension point; unit tested in isolation                                                      |
| `FrameworkDetectionService` | Multi-signal detection with confidence and a 60 s cache                            | Signals: `package.json`, `angular.json`, `vue.config.js`, `vite.config.js`, config files, test scripts |
| `ConfigurationService`      | Typed getters for every `fileCoverage.*` setting + `updateConfiguration`           | Defaults are duplicated in `package.json`, keep them in sync                                           |
| `StatusBarService`          | Status bar item, icon/colour by threshold, tooltip                                 | Click runs `fileCoverage.refreshCoverage`                                                              |
| `DecorationService`         | Gutter + overview-ruler marks for uncovered and barely-covered lines               | Requires `gutterDecorations`; writes SVG icons to `globalStorageUri` on activation                     |
| `CoverageHoverProvider`     | Line hover and file-level summary markdown                                         | Holds an in-memory `Map<path, FileCoverage>` fed by the manager                                        |
| `EditorTitleService`        | Per-editor badge                                                                   | One status bar item per editor URI, disposed on clear                                                  |
| `QuickActionService`        | Quick pick with the common actions                                                 | Also runs the configured test command in a terminal                                                    |
| `PerformanceCacheService`   | 30 s cache, 250 ms debounce, LRU-ish trimming above 1000 files                     | `setCachedCoverage` refreshes the TTL so individual entries are readable                               |
| `RealTimeCoverageExecutor`  | Builds and runs a per-file coverage command, reads the temporary report, cleans up | Only for Jest/Vitest/custom commands; guarded by workspace trust                                       |
| `FileCoverageExecutor`      | Earlier executor, superseded by `RealTimeCoverageExecutor`                         | Kept for reference and compiled, but not wired into the manager                                        |
| `ErrorHandlingService`      | Classifies errors (parse/file/config/command) and notifies                         | `safeExecute` / `safeExecuteSync` are the preferred wrappers                                           |
| `LoggingService`            | Output channel with levels                                                         | `debug` level traces discovery and merging decisions                                                   |
| `TelemetryService`          | Opt-in anonymous counters in `globalState`                                         | Nothing is transmitted; no network code exists in the extension                                        |
| `WorkspaceTrustService`     | Gates process execution                                                            | `validateTrustForCommand` before running anything                                                      |

## Optional test execution

`RealTimeCoverageExecutor` is only constructed when `fileCoverage.enableFileCoverage` is
true, and it is skipped entirely for Angular projects when `disableRealTimeForAngular` is
set (Karma cannot target a single component). When active:

1. a custom `runTestsCommand` wins, with `${file}` replaced by the workspace-relative path;
2. otherwise a command is derived from the detected framework (`jest` with a sibling test
   file or `--findRelatedTests`, `vitest run --coverage`, or `npm test` when the project
   has a test script);
3. Karma returns no command, so the report on disk stays authoritative;
4. the run has a 30 s timeout and is debounced for 2 s per file, and the temporary
   `.coverage-temp` directory is deleted afterwards.

Test success is inferred by scanning stdout/stderr for failure markers, which is
deliberately conservative: an unclear result is treated as "not passed" rather than
claiming success.

## Extension points

- **New coverage format** — add a parser method, register it in
  `CoverageProvider.parseCoverageFile`, add fixtures. See
  [COVERAGE-FORMATS.md](COVERAGE-FORMATS.md).
- **New UI surface** — read from `CoverageReport`/`FileCoverage` and receive data from
  `CoverageManager`; never read files directly.
- **New metric** — extend the types, populate it in every parser, and surface it in
  `StatusBarService`, `CoverageHoverProvider` and `ConfigurationService.getPreferredMetric`.
- **New detection signal** — add a private `detectFromX` method to
  `FrameworkDetectionService.performDetection` and push into `detectedFrom` so the
  confidence explanation stays truthful.

## Error handling policy

| Failure                                              | Behaviour                                                                              |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Coverage file missing                                | Report becomes `null`, status bar shows `$(question) No Coverage`, a warning is logged |
| Malformed report                                     | Parse error is logged, the file is skipped, other reports still apply                  |
| Missing file during read (`ENOENT`)                  | Treated as user-actionable: logged and notified with a _Retry_ action                  |
| Transient file errors (`EACCES`, `EMFILE`, `EAGAIN`) | Logged at info level without interrupting the user                                     |
| Test command failure                                 | Status bar shows the file with a ❌ marker, the last known report is still displayed   |
| Untrusted workspace                                  | Test execution is blocked and the user is pointed at workspace trust settings          |

## Performance characteristics

| Concern                               | Mitigation                                                                                   |
| ------------------------------------- | -------------------------------------------------------------------------------------------- |
| Re-reading reports on every keystroke | 250 ms debounce + 30 s cache                                                                 |
| Large reports                         | Parsing is single-pass; only aggregated metrics are retained per file                        |
| Decoration cost                       | Capped at 500 lines per category, applied through one decoration type each                   |
| Memory                                | Cache trimmed above 1000 entries; `lines.details` is dropped when a format cannot provide it |
| Hover latency                         | In-memory map lookup, no filesystem access                                                   |
