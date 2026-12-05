# Changelog

All notable changes to the "File Coverage Insight" extension will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Planned

- Support for additional coverage formats (Cobertura, JaCoCo)
- Coverage trend tracking and history
- Team coverage reporting dashboard
- Integration with popular CI/CD platforms
- Monorepo project support improvements
- Coverage threshold warnings and notifications

## [1.1.0] - 2026-11-07

### Added

- **Error and failure log capture**: errors and failed coverage/test runs are now kept
  separately from the normal output channel, persisted across restarts, and shown in the
  new **Show Error Logs** webview panel. Info/debug output is not recorded.
- **Email Error Logs** opens your default email client with the recorded logs addressed to
  the extension maintainer. **Export Error Logs** saves the full report to a file, and
  **Clear Error Logs** removes the captured logs and the File Coverage output channel.
- The email and show-log actions are available as editor title buttons for TypeScript and
  JavaScript files, and all four actions are available in the coverage quick pick.
- Documentation screenshots in `docs/screenshots/` for installation, the coverage view,
  the error log panel, the email flow, and log export.

## [1.0.1] - 2026-09-23

### Fixed

- **Extension could not be compiled**: `LineCoverage.details` was declared as a `Map`
  while every consumer and producer used an array, and a template literal in the
  real-time executor interpolated a `${file}` placeholder by mistake.
- **Per-line coverage was always empty**: LCOV `DA:` records were discarded, so hover
  tooltips and gutter decorations had no line data. They are parsed now.
- **Coverage reports shadowed each other**: Jest `coverage-summary.json` (absolute paths,
  aggregate only) hid the detailed entries from `lcov.info` / `coverage-final.json`
  (project-relative paths). Report keys are now canonicalised to absolute paths and the
  entry containing line detail wins.
- **V8 `file://` paths were mangled** by path normalization, so V8 reports never matched
  the open file.
- **Per-file cache entries were never returned** because `setCachedCoverage` did not mark
  the cache as fresh.
- **Gutter icons were silently dropped**: VS Code ignores `data:` URIs for
  `gutterIconPath`; real SVG files are written to extension storage instead.
- **Framework detection confidence** ignored agreeing signals (dependency + test script,
  or `package.json` + `angular.json`), which also made detection tests fail.
- Filesystem access used promisified `fs.readFile` callbacks; it now uses `fs.promises`
  consistently (which also made the existing mocks effective).

### Changed

- `fileCoverage.coverageFiles` now also lists `coverage/coverage-final.json`, the Jest
  default JSON reporter output that carries line-level data.
- `fileCoverage.enableFileCoverage` defaults to `false`. Opening a file displays the
  stored coverage report immediately, instead of running the test suite on every open.
  Enable it to opt into automatic test execution.
- Test suite: `npx jest` now passes (coverage collection is opt-in via `--coverage`),
  plus a new activation smoke test that drives the real extension against a real report.

### Marketplace and developer experience

- **Workflow triggers restricted to `main`**: `ci.yml` and `codeql.yml` now run only for pushes to
  `main` and, for CodeQL, the weekly schedule. Pull request checks and manual dispatch are off, so
  no other branch can start a workflow. A tag can point at any commit, so
  `release.yml` verifies with `git merge-base --is-ancestor` (using a full-history checkout) that
  the tagged commit is on `main` before it publishes, and fails with an explanatory error
  otherwise. New [GITHUB-ACTIONS.md](GITHUB-ACTIONS.md) documents the rules and how to change them.
- **Guidance when coverage is missing**: hovering a file that has no coverage now explains how to
  generate it (with the command for the detected framework), names the report paths that were
  searched, and links to Run Tests with Coverage, Refresh, Settings and the log. The status bar
  shows a "No Coverage" state whose tooltip carries the same instructions and whose click opens a
  new `File Coverage: Why Is Coverage Missing?` command. Excluded files (`.d.ts`, `*.test.*`,
  `*.spec.*`, `node_modules`) stay silent so the guidance never becomes noise.
- **Tooling**: adopted [Biome](https://biomejs.dev) for linting and TypeScript/JSON formatting
  (`biome.json`, `npm run check`), keeping Prettier for Markdown. ESLint and its dependencies were
  removed so there is a single linter. Added `.editorconfig` and `.gitattributes` (LF in the
  repository) so checks pass identically on Windows, macOS and Linux.
- **Build commands**: `npm run build:verify` builds `dist/extension.js` and loads it with a stubbed
  `vscode` module to prove the bundle exports `activate`/`deactivate`; `npm run run:dist` builds and
  opens a VS Code window against the bundle; `npm run package:list` previews the published files.
  `build` and `clean` are now cross-platform.
- **GitHub Actions**: comprehensive `ci.yml` (lint, format, typecheck, unit tests on Node 18/20/22,
  coverage with thresholds, Windows/macOS compatibility, build verification, packaging, dependency
  audit and a success gate) plus a new `codeql.yml` security scan. No workflow stores artifacts:
  nothing calls `actions/upload-artifact`, and releases are published straight to the Marketplace
  without attaching a VSIX to the GitHub release.
- **Tests**: added suites for `CoverageProvider`, `CoverageHoverProvider`, `StatusBarService`,
  `DecorationService` and `RealTimeCoverageExecutor` - 183 tests across 13 suites. Two real bugs
  surfaced: passing suites were reported as failed (`"0 failed"` matched a naive regex), and a
  debounced real-time run could leave the first caller's promise unresolved forever.
- **Coverage thresholds** in `jest.config.js` are now realistic regression floors instead of
  unreachable targets, so `npm run test:coverage` passes and still fails on regressions.
- **Glob fix**: report patterns such as `packages/*/coverage/lcov.info` are normalised to forward
  slashes before being handed to fast-glob, which previously made them fail on Windows.
- **Icon**: `images/icon.png` is now a real 128x128 PNG (the manifest previously pointed at
  a JPEG, which the Marketplace rejects).
- **Manifest**: added `capabilities.untrustedWorkspaces` and `capabilities.virtualWorkspaces`,
  `extensionKind: ["workspace"]`, `category` labels on all six commands, editor
  right-click menu entries, and two keybindings (`Ctrl+Alt+C` refresh,
  `Ctrl+Alt+Shift+C` quick actions). The description and keyword list were rewritten for
  Marketplace search (38 keywords covering metrics, runners and frameworks).
- **Package contents**: `.vscodeignore` is now a whitelist, so the VSIX ships exactly nine
  files instead of duplicating README/LICENSE/nls copies inside `dist/`.
- **Scripts**: added `typecheck`, `lint:fix`, `format`, `format:check`, `test:ci` and
  `test:coverage`; `build` and `clean` are now cross-platform (no `cmd`-only commands), so
  CI behaves the same on Linux and Windows.
- **Debug loop**: the _Run Extension_ launch configuration now builds `dist/extension.js`
  via `npm run build:dev` with source maps, instead of running the extension from stale
  output.
- **Docs**: rewrote `README.md` (search-friendly headings, format table, all 15 settings,
  troubleshooting, FAQ, privacy), `CONTRIBUTING.md` (setup, script reference, architecture
  tour, test map, release process), `PROJECT_STRUCTURE.md`, `QUICK_REFERENCE.md` and
  `MARKETPLACE_CHECKLIST.md`; added `docs/ARCHITECTURE.md` and `docs/COVERAGE-FORMATS.md`.
  Refreshed `LICENSE` attributions and the privacy notice.
- **CI/CD**: dropped the retired `actions/create-release`/`upload-release-asset` and the
  undeclared `audit-ci` step, updated Node matrix to 18/20/22, and made the release
  workflow attach the VSIX to the GitHub release before publishing.

## [1.0.0] - 2024-12-01

### Added

- 🎯 **Real-time Coverage Display**: Status bar shows coverage percentage for active files
- 📊 **Multi-format Support**: Jest, LCOV, Istanbul JSON, V8, and HTML coverage reports
- 🔧 **Framework Auto-detection**: Automatic detection of Jest, Vitest, Karma, Jasmine, and Mocha
- 🎨 **Gutter Decorations**: Visual indicators for uncovered lines in the editor
- 💡 **Rich Hover Tooltips**: Detailed coverage breakdown with line-by-line information
- ⚡ **Performance Optimizations**: Intelligent caching with 250ms debouncing
- 🌍 **Internationalization**: Support for English and Spanish languages
- 🎛️ **Comprehensive Configuration**: 8 customizable settings for personalized experience

### Features

- **Status Bar Integration**: Color-coded indicators (🟢 ≥80%, 🟡 ≥50%, 🔴 <50%)
- **Framework Detection**: Shows detected framework in status bar (e.g., "85% (Jest)")
- **Quick Actions Menu**: Easy access to common tasks and settings
- **Auto-refresh on Save**: Automatically updates coverage when files are saved
- **Custom Thresholds**: Configurable red/yellow coverage thresholds
- **Multiple Coverage Metrics**: Display lines, functions, branches, or statements
- **Error Handling**: Graceful error handling with detailed logging
- **Memory Efficient**: Processes up to 500 uncovered lines with optimization

### Commands

- `File Coverage: Refresh Coverage` - Manually refresh coverage data
- `File Coverage: Toggle Coverage Display` - Enable/disable status bar display
- `File Coverage: Show Coverage Actions` - Open quick actions menu
- `File Coverage: Run Tests with Coverage` - Execute configured test command
- `File Coverage: Show Framework Info` - Display framework detection details

### Configuration Options

- `fileCoverage.coverageFiles` - File patterns for coverage lookup
- `fileCoverage.preferredMetric` - Metric to display (lines/functions/branches/statements)
- `fileCoverage.thresholds` - Custom color thresholds
- `fileCoverage.telemetryEnabled` - Enable anonymous usage telemetry (default: false)
- `fileCoverage.logLevel` - Logging detail level (error/warn/info/debug)

### Security & Privacy (Step 9)

- **🔒 Workspace Trust**: Respects VS Code workspace trust settings for security
- **📊 Opt-in Telemetry**: Anonymous usage data collection (disabled by default)
- **🛡️ Privacy First**: No personal data, file paths, or code content collected
- **⚠️ Error Handling**: All parsing and file system errors handled gracefully
- **📋 Centralized Logging**: Structured logging to "File Coverage" output channel
- **🔧 Secure Commands**: Test execution blocked in untrusted workspaces

### Error Handling & Reliability

- **Parse Error Recovery**: Invalid coverage files don't crash the extension
- **File System Resilience**: Graceful handling of missing or inaccessible files
- **Configuration Validation**: Clear error messages for invalid settings
- **Command Safety**: Workspace trust validation before executing test commands
- **Telemetry Transparency**: View collected data anytime with dedicated command

### Telemetry Data (When Enabled)

- Extension activation count
- Parse error count by type (lcov, istanbul, v8)
- Framework detection count (jest, vitest, karma, etc.)
- No personal information, file paths, or code content
- `fileCoverage.refreshOnSave` - Auto-refresh on file save
- `fileCoverage.showInStatusBar` - Status bar display toggle
- `fileCoverage.runTestsCommand` - Custom test command
- `fileCoverage.gutterDecorations` - Uncovered line highlighting
- `fileCoverage.autoDetectFramework` - Framework auto-detection

### Technical Implementation

- **TypeScript**: Full type safety with strict configuration
- **Testing**: Comprehensive test suite with 80%+ coverage requirement
- **Performance**: Debounced updates and intelligent caching
- **Architecture**: Clean separation with services pattern
- **Error Handling**: Comprehensive logging to "File Coverage" output channel
- **Build System**: esbuild for optimized bundle size (118KB minified)

### Supported Formats

- **Jest**: `coverage-summary.json`
- **LCOV**: `.info` files with line-by-line details
- **Istanbul**: JSON coverage with statement mapping
- **V8**: Chrome V8 coverage format
- **HTML**: Coverage reports with embedded data

### Supported Frameworks

- **Jest** - React, Node.js projects
- **Vitest** - Vue, Vite projects
- **Karma** - Angular projects
- **Jasmine** - Legacy Angular projects
- **Mocha** - Node.js projects

### Project Types

- **Angular** - Automatic detection via `angular.json`
- **React** - Detection via React dependencies
- **Vue** - Detection via Vue dependencies and config files
- **Node.js** - Generic Node.js projects

### Privacy & Security

- ✅ No data collection or telemetry
- ✅ Local processing only
- ✅ No network requests
- ✅ Open source and auditable
- ✅ Respects user privacy completely

---

## Release Notes

### 🚀 Getting Started

1. Install the extension from VS Code Marketplace
2. Run your tests with coverage: `npm test -- --coverage`
3. Open any `.ts`, `.js`, `.tsx`, or `.jsx` file
4. See coverage percentage in status bar automatically

### 🔧 Quick Configuration

```json
{
    "fileCoverage.preferredMetric": "lines",
    "fileCoverage.thresholds": { "red": 60, "yellow": 85 },
    "fileCoverage.gutterDecorations": true
}
```

### 📊 Example Output

- Status Bar: `✅ 87% (Jest)` - High coverage with Jest
- Tooltip: Detailed breakdown with framework info
- Gutter: Red indicators on uncovered lines

---

For more information about releases, visit our [GitHub Releases](https://github.com/your-username/vscode-file-coverage/releases) page.
