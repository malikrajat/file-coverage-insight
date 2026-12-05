# File Coverage Insight

<p align="center">
  <img src="https://img.shields.io/visual-studio-marketplace/v/RajatMalik.file-coverage-insight?label=marketplace&logo=visualstudiocode&logoColor=white" alt="Marketplace version">
  <img src="https://img.shields.io/visual-studio-marketplace/d/RajatMalik.file-coverage-insight?label=installs" alt="Marketplace installs">
  <img src="https://img.shields.io/visual-studio-marketplace/r/RajatMalik.file-coverage-insight?label=rating" alt="Marketplace rating">
  <img src="https://img.shields.io/badge/VS%20Code-1.74%2B-007ACC?logo=visualstudiocode&logoColor=white" alt="VS Code 1.74 or newer">
  <img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT license">
  <img src="https://img.shields.io/github/actions/workflow/status/malikrajat/file-coverage-insight/ci.yml?branch=main&label=CI" alt="CI status">
  <img src="https://img.shields.io/badge/setup-zero-success" alt="Zero configuration">
  <img src="https://img.shields.io/badge/formats-LCOV%20%7C%20Istanbul%20%7C%20Jest%20%7C%20V8%20%7C%20HTML-blue" alt="Supported coverage formats">
  <img src="https://img.shields.io/badge/frameworks-Jest%20%7C%20Vitest%20%7C%20Karma%20%7C%20Jasmine%20%7C%20Mocha-blue" alt="Supported test frameworks">
  <img src="https://img.shields.io/badge/languages-TypeScript%20%7C%20JavaScript%20%7C%20TSX%20%7C%20JSX-blue" alt="Supported languages">
  <img src="https://img.shields.io/badge/status%20bar-supported-success" alt="Status bar support">
  <img src="https://img.shields.io/badge/hover%20details-per%20line-success" alt="Per-line hover details">
  <img src="https://img.shields.io/badge/gutter%20decorations-supported-success" alt="Gutter decorations">
  <img src="https://img.shields.io/badge/monorepos-supported-success" alt="Monorepo support">
  <img src="https://img.shields.io/badge/remote-SSH%20%7C%20WSL%20%7C%20Containers%20%7C%20Codespaces-blue" alt="Remote development support">
  <img src="https://img.shields.io/badge/workspace%20trust-respected-success" alt="Respects workspace trust">
  <img src="https://img.shields.io/badge/telemetry-off%20by%20default-success" alt="Telemetry off by default">
  <img src="https://img.shields.io/badge/uploads-none-success" alt="No uploads">
  <img src="https://img.shields.io/badge/extension%20kind-workspace-blue" alt="Runs in the workspace extension host">
  <img src="https://img.shields.io/badge/i18n-English%20%7C%20Espa%C3%B1ol-blue" alt="English and Spanish localisation">
  <img src="https://img.shields.io/badge/tests-199%20passing-success" alt="199 tests passing">
  <img src="https://img.shields.io/badge/test%20suites-14-blue" alt="14 test suites">
  <img src="https://img.shields.io/badge/TypeScript-strict%20mode-success" alt="Strict TypeScript">
  <img src="https://img.shields.io/badge/linting-Biome-blue" alt="Linted with Biome">
  <img src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg" alt="PRs welcome">
  <img src="https://img.shields.io/badge/Maintained-yes-success" alt="Maintained">
</p>

<div align="center">
  <h3>
    <a href="https://marketplace.visualstudio.com/items?itemName=RajatMalik.file-coverage-insight">View on Marketplace</a>
    •
    <a href="https://github.com/malikrajat/file-coverage-insight">Source Code</a>
    •
    <a href="#quick-start">Quick Start</a>
    •
    <a href="./docs/ARCHITECTURE.md">Documentation</a>
  </h3>
</div>

<div align="center">
  <p>
    <strong>Zero Configuration</strong> ·
    <strong>Report First</strong> ·
    <strong>Per-File Metrics</strong> ·
    <strong>Framework Aware</strong> ·
    <strong>Privacy Respecting</strong>
  </p>
</div>

## See It In Action

<div align="center">

  <img src="./docs/screenshots/02-coverage-overview.png" alt="A VS Code window with a TypeScript file open: the status bar shows 82% (Jest), the editor title shows the coverage badge, error-log buttons and a quick-actions button, and the editor reports coverage for the open file" width="1000" />

</div>

## Table of Contents

- [Installation](#1-installation)
- [Quick Start / Usage](#quick-start)
- [Features](#features)
- [Supported Coverage Reports](#supported-coverage-reports)
- [Commands & Keybindings](#commands-and-keybindings)
- [Settings](#settings)
- [Framework Setup](#framework-setup)
- [Coverage Formats](./docs/COVERAGE-FORMATS.md)
- [Architecture](./docs/ARCHITECTURE.md)
- [How Coverage Is Matched](#how-coverage-is-matched-to-your-file)
- [Performance Optimization](#performance-optimization)
- [Remote Development](#remote-development)
- [Migration & Versioning](#migration-guide)
- [FAQ](#faq)
- [Troubleshooting](#troubleshooting)
- [Privacy and Telemetry](#privacy-and-telemetry)
- [Contributing](./CONTRIBUTING.md)
- [Project Structure](./PROJECT_STRUCTURE.md)
- [Changelog](./CHANGELOG.md)
- [License](./LICENSE)
- [Screenshots](#screenshots)

## Live Demo & Playground

|                                                                                                                                                                                                                                                                                                                                                                                             |                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| <a href="https://marketplace.visualstudio.com/items?itemName=RajatMalik.file-coverage-insight" target="_blank"><img src="https://img.shields.io/badge/Install_from_Marketplace-007ACC?style=for-the-badge&logo=visualstudiocode&logoColor=white" alt="Install from Marketplace"/></a><br/><br/><sub><b>One-Click Install</b></sub><br/><sub>Search “File Coverage Insight” in VS Code</sub> | <a href="./QUICK_REFERENCE.md" target="_blank"><img src="https://img.shields.io/badge/Quick_Reference-1976D2?style=for-the-badge&logo=readthedocs&logoColor=white" alt="Quick reference"/></a><br/><br/><sub><b>One-Page Cheat Sheet</b></sub><br/><sub>Commands, settings and fixes at a glance</sub>                           |
| <a href="./docs/ARCHITECTURE.md" target="_blank"><img src="https://img.shields.io/badge/Architecture_%26_Decisions-375A7F?style=for-the-badge&logo=readthedocs&logoColor=white" alt="Architecture and decisions"/></a><br/><br/><sub><b>Architecture &amp; Decisions</b></sub><br/><sub>How reports are read, merged and drawn</sub>                                                        | <a href="./docs/COVERAGE-FORMATS.md" target="_blank"><img src="https://img.shields.io/badge/Coverage_Formats-375A7F?style=for-the-badge&logo=readthedocs&logoColor=white" alt="Coverage formats"/></a><br/><br/><sub><b>Format Reference</b></sub><br/><sub>Exact parsing rules for every report type</sub>                      |
| <a href="https://github.com/malikrajat/file-coverage-insight" target="_blank"><img src="https://img.shields.io/badge/GitHub_Repo-181717?style=for-the-badge&logo=github&logoColor=white" alt="GitHub repository"/></a><br/><br/><sub><b>Source Code</b></sub><br/><sub>Star, fork and contribute</sub>                                                                                      | <a href="https://github.com/malikrajat/file-coverage-insight/issues" target="_blank"><img src="https://img.shields.io/badge/Report_an_Issue-CC0000?style=for-the-badge&logo=github&logoColor=white" alt="Report an issue"/></a><br/><br/><sub><b>Feedback &amp; Bugs</b></sub><br/><sub>Ask a question or report a problem</sub> |

---

## Quick Start

**File Coverage Insight turns the coverage report your test runner already writes into per-file feedback in the editor.** It reads LCOV, Istanbul JSON, Jest's summary, V8 and HTML reports, resolves the different path styles onto one canonical file, and paints the result in the status bar, in hovers and in the gutter — without a test-runner plugin, a wrapper, a watcher, a backend or an account.

It works with Jest, Vitest, Karma/Angular, Jasmine, Mocha (via Istanbul/nyc/c8) and any tool that can emit LCOV, Istanbul JSON, Jest JSON summary, V8 or HTML coverage. Reports are read from disk, so the extension stays fast: no test process starts unless you explicitly opt in.

### Installation

```bash
code --install-extension RajatMalik.file-coverage-insight
```

### Basic Usage

Generate coverage once with your existing test runner, then open any TypeScript or JavaScript file:

```bash
npx jest --coverage            # Jest
npx vitest run --coverage      # Vitest
ng test --code-coverage --watch=false   # Angular / Karma
npx c8 npm test                # c8 / nyc / Mocha / Jasmine
```

```jsonc
// .vscode/settings.json — optional, the defaults already work
{
    "fileCoverage.preferredMetric": "branches",
    "fileCoverage.thresholds": { "red": 60, "yellow": 85 },
    "fileCoverage.gutterDecorations": true,
}
```

Look at the bottom-right status bar: coverage for **that file** appears instantly, colour-coded by your thresholds. Hover a line for its execution count, or open the gutter to see which lines never ran. No backend, no upload, no account — coverage never leaves your machine.

---

## Features

- **Per-file metrics in the status bar**: lines, functions, branches or statements, whichever you prefer, colour-coded against your own thresholds, with the detected framework beside it
- **Per-line hover details**: whether a line is covered, how many times it ran, a warning for barely executed lines, and a summary table of all four metrics for the file
- **Helpful when a file has no coverage yet**: the hover and the status bar name the command that generates the report for your framework and list the report paths that were searched
- **Gutter highlighting**: red marks for never-executed lines and orange marks for covered-but-barely-executed lines, so dead or untested branches stand out while you read
- **Framework auto-detection**: Jest, Vitest, Karma, Jasmine and Mocha, plus Angular/React/Vue/Node project detection with a confidence score and the signals that produced it
- **Multi-format, multi-report merging**: Jest's `coverage-summary.json`, Istanbul's `coverage-final.json`, LCOV, V8 and HTML reports are combined, and the report carrying real line data always wins
- **Works in monorepos**: coverage reports are searched per workspace folder, and globs such as `packages/*/coverage/lcov.info` are supported
- **Configurable thresholds**: red/yellow/green cut-offs are settings, not hard-coded opinions, and the preferred metric can change per workspace
- **Read-mostly by default**: opening a file reads the report on disk; automatic test execution is opt-in and can be disabled for Angular projects where Karma runs whole suites
- **Error and failure logs kept separately**: errors and failed coverage/test runs are persisted, shown in a dedicated panel, and can be emailed, exported or cleared without digging through info/debug output
- **Editor-native actions**: commands, keybindings, editor-title buttons, right-click menu entries and a quick pick for the actions you reach for daily
- **Privacy-respecting**: everything is processed locally, the extension contains no network code, and anonymous telemetry is opt-in and stays on your machine
- **Workspace-trust aware**: coverage reports are always read and displayed, but running a test command waits until the workspace is trusted
- **Remote-ready**: `extensionKind: ["workspace"]` means it runs where your files are — Remote SSH, WSL, dev containers and Codespaces included
- **Fast by design**: a 30-second parse cache, 250 ms debounce, capped decorations and an in-memory hover map keep updates off the keystroke path
- **Strictly typed**: TypeScript `strict` mode, 199 tests across 14 suites, an activation smoke test, and Biome for linting and formatting
- **No runtime surprises**: a missing or malformed report degrades to “No Coverage” for that file instead of breaking activation
- **Bilingual UI**: English and Spanish strings ship with the extension
- **Tiny published footprint**: the VSIX contains only the manifest, localisation files, the bundled extension, README, CHANGELOG, LICENSE, the icon and the documentation screenshots

---

## Supported coverage reports

| Report                                           | Typical producer                     | Lines       | Statements  | Functions   | Branches    |
| ------------------------------------------------ | ------------------------------------ | ----------- | ----------- | ----------- | ----------- |
| `coverage/coverage-final.json`                   | Jest, nyc, c8, Istanbul              | ✅          | ✅          | ✅          | ✅          |
| `coverage/lcov.info`                             | Jest, Angular/Karma, Vitest, c8, nyc | ✅          | ~ as lines  | ✅          | ✅          |
| `coverage/coverage-summary.json`                 | Jest `json-summary`, Angular         | % only      | % only      | % only      | % only      |
| `coverage/v8-final.json`                         | Node's built-in V8 coverage          | estimated   | estimated   | ✅          | —           |
| HTML reports with embedded `window.__coverage__` | Istanbul `html` reporter             | best effort | best effort | best effort | best effort |

> Only `coverage-final.json` and `lcov.info` carry per-line data. Coverage percentages show up for all formats, but hover details and gutter highlighting need one of those two. See [docs/COVERAGE-FORMATS.md](docs/COVERAGE-FORMATS.md) for the exact parsing rules.

Supported files are those VS Code reports as TypeScript or JavaScript — `.ts`, `.tsx`, `.mts`, `.cts`, `.js`, `.jsx`, `.mjs`, `.cjs` — as long as they live inside your workspace. The tab-bar and right-click actions appear for `.ts`, `.tsx`, `.js` and `.jsx`. Test files, `.d.ts` declarations and `node_modules` are skipped on purpose.

---

## Quick Start Guide

### 1. Installation

Choose your preferred channel:

```bash
# VS Code Marketplace (recommended)
code --install-extension RajatMalik.file-coverage-insight

# From a VSIX built in this repository
npm run package
code --install-extension file-coverage-insight-1.1.0.vsix
```

You can also search for _File Coverage Insight_ in the Extensions view and click **Install**.

**Requirements:** VS Code 1.74 or newer. Nothing else — no test-runner dependency, no configuration file and no plugin inside your test setup.

### 2. Basic integration

#### Option A: Read the reports your runner already writes (recommended)

This is the default. The extension never starts a test process unless you ask for one.

```jsonc
// .vscode/settings.json
{
    "fileCoverage.coverageFiles": [
        "coverage/coverage-final.json",
        "coverage/coverage-summary.json",
        "coverage/lcov.info",
        "coverage/v8-final.json",
    ],
    "fileCoverage.enableFileCoverage": false,
}
```

Run your tests with coverage once, then open a source file. The status bar, hover and gutter fill in automatically.

#### Option B: Let the extension run tests for the open file

Turn on the opt-in executor when you want fresh coverage without leaving the editor:

```jsonc
// .vscode/settings.json
{
    "fileCoverage.enableFileCoverage": true,
    "fileCoverage.runTestsCommand": "npx jest ${file} --coverage",
    "fileCoverage.coverageOnFileOpen": true,
    "fileCoverage.coverageOnFileChange": false,
}
```

`${file}` is replaced with the workspace-relative path of the current file. Without a custom command, the extension derives one from the detected framework; Karma returns no per-file command, and the report on disk stays authoritative.

| Mode                            | What it does                                                  | Best for                                        |
| ------------------------------- | ------------------------------------------------------------- | ----------------------------------------------- |
| Read reports (`false`, default) | Reads `coverageFiles` from disk; no process is started        | Everyday editing, CI-generated reports, Angular |
| Run per file (`true`)           | Runs the configured command for the open file, then refreshes | Fast Jest/Vitest feedback loops                 |

### 3. Common use cases

#### Debugging a file that has no coverage

Open the file or hover it. The extension tells you which command to run for the detected framework, lists the report paths it searched, and offers buttons to run tests, refresh, open settings or open the log. Clicking a status bar item that reads **No Coverage** opens the same guidance as _File Coverage: Why Is Coverage Missing?_.

```bash
# The guidance picks the right command for your project, for example:
npx jest --coverage
```

#### Tightening the bar for one workspace

```jsonc
// .vscode/settings.json
{
    "fileCoverage.preferredMetric": "branches",
    "fileCoverage.thresholds": { "red": 70, "yellow": 90 },
    "fileCoverage.gutterDecorations": true,
}
```

The status bar turns red below 70%, orange below 90% and green at or above 90%. The hover always lists all four metrics, regardless of the preferred one.

#### Keeping Angular/Karma read-only

Angular projects are handled read-only by default because Karma runs whole suites rather than a single component:

```jsonc
{
    "fileCoverage.disableRealTimeForAngular": true,
}
```

`coverage/lcov.info` gives percentages _and_ line detail, so hover and gutters work without launching Karma. To also get `coverage-final.json`, add `json` to `coverageReporters` in `angular.json`.

#### Getting coverage from a monorepo package

```jsonc
{
    "fileCoverage.coverageFiles": [
        "packages/*/coverage/lcov.info",
        "packages/*/coverage/coverage-final.json",
    ],
}
```

Every workspace folder is scanned, and entries that describe the same file are merged with per-line data taking priority.

#### Sending a failure report to the maintainer

Run _File Coverage: Show Error Logs_ to review only the error/failure events, then use **Email Error Logs** to open a pre-filled email or **Export Error Logs** to save the full report and attach it to an issue.

### 4. Advanced configuration

```jsonc
// .vscode/settings.json
{
    "fileCoverage.coverageFiles": [
        "coverage/coverage-final.json",
        "coverage/coverage-summary.json",
        "coverage/lcov.info",
        "coverage/v8-final.json",
    ],
    "fileCoverage.preferredMetric": "lines",
    "fileCoverage.thresholds": { "red": 50, "yellow": 80 },
    "fileCoverage.refreshOnSave": true,
    "fileCoverage.showInStatusBar": true,
    "fileCoverage.runTestsCommand": "npx jest ${file} --coverage",
    "fileCoverage.enableFileCoverage": false,
    "fileCoverage.coverageOnFileOpen": true,
    "fileCoverage.coverageOnFileChange": true,
    "fileCoverage.excludePatterns": [
        "**/*.d.ts",
        "**/node_modules/**",
        "**/*.test.*",
        "**/*.spec.*",
    ],
    "fileCoverage.disableRealTimeForAngular": true,
    "fileCoverage.gutterDecorations": false,
    "fileCoverage.autoDetectFramework": true,
    "fileCoverage.telemetryEnabled": false,
    "fileCoverage.logLevel": "info",
}
```

Settings are ordinary VS Code user or workspace settings; a workspace value overrides the user value. The manifest declares the accepted types, enums and the 0–100 range for both thresholds, so VS Code flags invalid values in the Settings UI. Only `enableFileCoverage` and `runTestsCommand` are restricted in untrusted workspaces.

### 5. Everyday commands

| Action                              | How                                                                     |
| ----------------------------------- | ----------------------------------------------------------------------- |
| Refresh coverage                    | `Ctrl+Alt+C` / `Cmd+Alt+C`, click the status bar, or use the tab button |
| Open the quick actions              | `Ctrl+Alt+Shift+C`, the tab button, or right-click a TS/JS file         |
| Run tests with coverage             | Quick actions → _Run Tests with Coverage_                               |
| Open the HTML coverage report       | Quick actions → _Open Coverage Report_                                  |
| Toggle gutter decorations           | Quick actions → _Toggle Gutter Decorations_                             |
| Review, email, export or clear logs | Quick actions, the tab-bar buttons, or the Command Palette              |
| Everything else                     | `Ctrl+Shift+P` and type “File Coverage”                                 |

### 6. Status bar, hover and editor signals

```text
Status bar (bottom right)          Hover on any line
  [ check ] 82% (Jest)             ### Line Coverage
  click to refresh                 Line 12: Covered - ran 7 times

Editor title (tab bar)             | Metric     | Coverage    | Status |
  [ 82% ] [refresh] [actions]      | Lines      | 42/51 (82%) | green  |
                                   | Functions  | 14/19 (74%) | orange |
Gutter (fileCoverage.              | Branches   | 12/16 (75%) | orange |
  gutterDecorations: true)         | Statements | 42/51 (82%) | green  |
  line 41  red    = never executed
  line 42  orange = covered, but fewer than 3 runs
```

The status bar item shows your preferred metric, is colour-coded by your thresholds, and its tooltip lists every metric together with the detected framework, project type, detection confidence and the signals that produced the detection. Clicking it refreshes coverage; when there is no data, it opens step-by-step help instead.

| Status bar state          | Meaning                                           |
| ------------------------- | ------------------------------------------------- |
| `$(check) 82% (Jest)`     | 82% of the preferred metric; Jest was detected    |
| `$(warning) 65%`          | Below the `yellow` threshold (default 80)         |
| `$(error) 42%`            | Below the `red` threshold (default 50)            |
| `$(question) No Coverage` | No report entry for this file; click for guidance |

| Hover signal             | Meaning                                              |
| ------------------------ | ---------------------------------------------------- |
| ✅ Covered — ran 7 times | The line executed; the count is shown                |
| ⚠️ Low execution count   | The line ran fewer than three times                  |
| ❌ Uncovered             | No test reached this line                            |
| File summary table       | All four metrics, thresholds and framework detection |

Gutter marks are opt-in. Red marks never-executed lines; orange marks lines covered fewer than three times. Both are capped at 500 lines per category and update through a single debounced pass, so large files stay responsive.

### 7. Error and failure logs

Errors and failed coverage/test runs are recorded separately from the normal **File Coverage** output channel, persisted across restarts, and shown in the **Error & failure logs** panel. Info and debug messages are not recorded there, so the list stays focused on things that need attention.

- **Show Error Logs** opens the panel with the recorded entries.
- **Email Error Logs** opens your default mail client with the report pre-filled and addressed to the maintainer.
- **Export Error Logs** saves a timestamped `.log` report that you can attach to an email or a GitHub issue.
- **Clear Error Logs** removes the captured logs and the **File Coverage** output channel.

The email and show-log actions also appear as editor-title buttons for TypeScript and JavaScript files, and all four actions are available from the coverage quick pick.

---

## Coverage Recipes

Every recipe below is copy-paste ready:

| Recipe                            | Description                                                             | Where                                                  |
| --------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------ |
| **Basic File Coverage**           | The smallest setup: generate a report, open a file, read the status bar | [Quick Start](#quick-start)                            |
| **Missing Coverage Guidance**     | Let the hover and status bar explain how to generate the report         | [Troubleshooting](#troubleshooting)                    |
| **Thresholds & Preferred Metric** | Tune red/yellow cut-offs and choose lines, branches or functions        | [Settings](#settings)                                  |
| **Status Bar & Hover**            | Read the table, colours, tooltips and line execution counts             | [What you see](#6-status-bar-hover-and-editor-signals) |
| **Jest / React / Node / Next.js** | Default reporters already produce the reports the extension needs       | [Jest](#jest-react-node-nextjs)                        |
| **Vitest**                        | Choose the V8 or Istanbul provider and add the LCOV reporter            | [Vitest](#vitest)                                      |
| **Angular / Karma**               | Read Angular's report without launching Karma for one component         | [Angular and Karma](#angular-and-karma)                |
| **c8 / nyc / Mocha / Jasmine**    | Wrap any runner and produce Istanbul JSON or LCOV                       | [c8, nyc, Mocha, Jasmine](#c8-nyc-mocha-jasmine)       |
| **Monorepos**                     | Point `coverageFiles` at a glob and let per-folder reports merge        | [Monorepos](#monorepos)                                |
| **Remote & Containers**           | Run in the workspace host over SSH, WSL, dev containers or Codespaces   | [Remote Development](#remote-development)              |
| **Error Logs & Export**           | Review, email, export or clear recorded failures                        | [Error and failure logs](#7-error-and-failure-logs)    |
| **Testing the Extension**         | Unit, integration and activation-smoke tests for contributors           | [Testing the Extension](#testing-the-extension)        |

[View the one-page quick reference](./QUICK_REFERENCE.md)

---

## Documentation

| Documentation                                                         | Description                                                     |
| --------------------------------------------------------------------- | --------------------------------------------------------------- |
| **[Quick Reference](./QUICK_REFERENCE.md)**                           | Commands, settings, report paths and quick fixes on one page    |
| **[Architecture](./docs/ARCHITECTURE.md)**                            | Activation, runtime flow, data model, services and error policy |
| **[Coverage Formats](./docs/COVERAGE-FORMATS.md)**                    | Exact parsing rules for every supported report                  |
| **[Configuration](#settings)**                                        | Every setting, its default and when to change it                |
| **[Commands](#commands-and-keybindings)**                             | Every command, keybinding and menu entry                        |
| **[Matching Model](#how-coverage-is-matched-to-your-file)**           | How report paths are canonicalised and merged                   |
| **[Framework Setup](#framework-setup)**                               | Jest, Vitest, Angular, c8, nyc and monorepo recipes             |
| **[Performance](./docs/ARCHITECTURE.md#performance-characteristics)** | Caching, debouncing and decoration limits                       |
| **[Migration](#migration-guide)**                                     | Upgrade notes for 1.0.x users                                   |
| **[Troubleshooting](#troubleshooting)**                               | Common failures and their causes                                |
| **[Contributing](./CONTRIBUTING.md)**                                 | Development setup, scripts, tests and release process           |
| **[Project Structure](./PROJECT_STRUCTURE.md)**                       | File-by-file map, build pipeline and packaging                  |

---

## Installation & Setup

For detailed installation instructions, see the [Quick Start Guide](#1-installation).

The extension ships as a pre-bundled VSIX and has no test-runner dependency. Install it from the Marketplace:

```bash
code --install-extension RajatMalik.file-coverage-insight
```

Or build and install the VSIX from this repository:

```bash
npm ci
npm run package
code --install-extension file-coverage-insight-1.1.0.vsix
```

`npm run package:list` prints exactly which files will ship; the published package contains the manifest, English and Spanish strings, `dist/extension.js`, `README.md`, `CHANGELOG.md`, `LICENSE`, `images/icon.png` and the documentation screenshots under `docs/screenshots/`.

---

## Usage

For comprehensive usage examples and every setting, see the [Quick Start](#quick-start) and [Settings](#settings) sections.

The runtime path is deliberately short:

1. VS Code opens or saves a TypeScript/JavaScript document.
2. The extension checks whether the file is supported, inside a workspace and not excluded.
3. It looks up a cached report (30-second TTL) or re-reads the configured report files.
4. Report keys are canonicalised to absolute paths and merged, keeping entries that carry per-line data.
5. The open file is resolved by exact path, case-insensitive path, path suffix or basename.
6. The status bar, hover provider, gutter decorations and editor-title badge update together.
7. If `enableFileCoverage` is on, an opt-in per-file test run may refresh the report first.

Everything is local. A malformed report is logged and skipped; activation continues and the extension degrades to “No Coverage” for that file.

---

## Settings

All settings live under `fileCoverage.` and are described in the Settings UI (`Ctrl+,` → search “File Coverage”).

| Setting                                  | Type      | Default                                                                                                              | Description                                                                                                   |
| ---------------------------------------- | --------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `fileCoverage.coverageFiles`             | `array`   | `["coverage/coverage-final.json", "coverage/coverage-summary.json", "coverage/lcov.info", "coverage/v8-final.json"]` | Report files to read, relative to each workspace folder. Globs are supported.                                 |
| `fileCoverage.preferredMetric`           | `enum`    | `"lines"`                                                                                                            | Which metric the status bar shows: `lines`, `functions`, `branches` or `statements`.                          |
| `fileCoverage.thresholds`                | `object`  | `{"red": 50, "yellow": 80}`                                                                                          | Colour cut-offs. Below `red` is red, below `yellow` is orange, otherwise green.                               |
| `fileCoverage.refreshOnSave`             | `boolean` | `true`                                                                                                               | Re-read the reports when you save a file.                                                                     |
| `fileCoverage.showInStatusBar`           | `boolean` | `true`                                                                                                               | Show coverage in the status bar.                                                                              |
| `fileCoverage.runTestsCommand`           | `string`  | `""`                                                                                                                 | Custom command to run tests with coverage. Use `${file}` for the workspace-relative path of the current file. |
| `fileCoverage.enableFileCoverage`        | `boolean` | `false`                                                                                                              | Master switch for running tests automatically. When off, only stored reports are read.                        |
| `fileCoverage.coverageOnFileOpen`        | `boolean` | `true`                                                                                                               | Update the display when a file is opened (runs tests if `enableFileCoverage` is on).                          |
| `fileCoverage.coverageOnFileChange`      | `boolean` | `true`                                                                                                               | Update the display while editing, debounced (runs tests if `enableFileCoverage` is on).                       |
| `fileCoverage.excludePatterns`           | `array`   | `["**/*.d.ts", "**/node_modules/**", "**/*.test.*", "**/*.spec.*"]`                                                  | Files that are never processed.                                                                               |
| `fileCoverage.disableRealTimeForAngular` | `boolean` | `true`                                                                                                               | Never run per-file tests in Angular projects (Karma runs whole suites).                                       |
| `fileCoverage.gutterDecorations`         | `boolean` | `false`                                                                                                              | Highlight uncovered lines in the gutter and overview ruler.                                                   |
| `fileCoverage.autoDetectFramework`       | `boolean` | `true`                                                                                                               | Detect Jest/Vitest/Karma/Jasmine/Mocha automatically.                                                         |
| `fileCoverage.telemetryEnabled`          | `boolean` | `false`                                                                                                              | Opt in to anonymous, local-only usage counters.                                                               |
| `fileCoverage.logLevel`                  | `enum`    | `"info"`                                                                                                             | Output channel verbosity: `error`, `warn`, `info`, `debug`.                                                   |

Example `.vscode/settings.json`:

```json
{
    "fileCoverage.preferredMetric": "branches",
    "fileCoverage.thresholds": { "red": 60, "yellow": 85 },
    "fileCoverage.gutterDecorations": true,
    "fileCoverage.coverageFiles": [
        "coverage/coverage-final.json",
        "coverage/lcov.info",
        "packages/*/coverage/lcov.info"
    ]
}
```

---

## Commands and keybindings

| Command (Command Palette)                      | Keybinding                 | What it does                                                               |
| ---------------------------------------------- | -------------------------- | -------------------------------------------------------------------------- |
| `File Coverage: Refresh Coverage`              | `Ctrl+Alt+C` / `Cmd+Alt+C` | Re-read the coverage reports and update the editor                         |
| `File Coverage: Show Coverage Actions`         | `Ctrl+Alt+Shift+C`         | Quick pick: run tests, open the HTML report, open settings, toggle gutters |
| `File Coverage: Toggle Coverage Display`       | —                          | Show/hide the status bar item                                              |
| `File Coverage: Run Tests with Coverage`       | —                          | Runs your configured command in a terminal, then refreshes                 |
| `File Coverage: Show Framework Detection Info` | —                          | Explains _why_ a framework was detected, with confidence                   |
| `File Coverage: Show Telemetry Information`    | —                          | Shows what (if anything) is collected locally                              |
| `File Coverage: Email Error Logs`              | —                          | Opens your email client with the recorded error/failure logs               |
| `File Coverage: Show Error Logs`               | —                          | Opens a panel listing every recorded error and failure                     |
| `File Coverage: Export Error Logs`             | —                          | Saves the full error log report to a file                                  |
| `File Coverage: Clear Error Logs`              | —                          | Clears the captured error logs and the File Coverage output channel        |

`File Coverage: Why Is Coverage Missing?` is what opens when you click a status bar item that reads “No Coverage”: it names the command for the detected framework, lists the report paths that were searched, and offers buttons to run tests, refresh, open settings or open the log.

Error and failure events are recorded separately from the normal output channel, so they are not lost among info/debug messages. Use **Show Error Logs** to review them, **Export Error Logs** to save a report, **Email Error Logs** to send the report to the maintainer, or **Clear Error Logs** to remove them. These actions are also available from the coverage quick pick and as two buttons in the editor tab bar.

Refresh, Show Coverage Actions, Email Error Logs and Show Error Logs are also available in the editor tab bar for `.ts`, `.tsx`, `.js` and `.jsx` files; Refresh and Show Coverage Actions are in the editor right-click menu too.

---

## Framework setup

### Jest (React, Node, Next.js)

```bash
npx jest --coverage
```

Jest writes `coverage/lcov.info` and `coverage/coverage-final.json` with its default reporters, so everything — percentages, hover detail and gutters — works out of the box. Create React App users can run `npm test -- --coverage --watchAll=false`.

### Vitest

```bash
npx vitest run --coverage
```

`@vitest/coverage-v8` and `@vitest/coverage-istanbul` both emit reports this extension understands. If you use the V8 provider and want per-line detail, set the `lcov` reporter in `vitest.config.ts`:

```ts
test: {
    coverage: {
        reporter: ['text', 'lcov', 'json-summary'];
    }
}
```

### Angular and Karma

```bash
ng test --code-coverage --watch=false
```

Angular projects are handled read-only: the extension reads the report Angular already generated rather than trying to launch Karma for one component. `coverage/lcov.info` gives you percentages _and_ line detail, so hover and gutters work. To also get `coverage-final.json`, add `json` to `coverageReporters` in `angular.json`.

### c8, nyc, Mocha, Jasmine

```bash
npx c8 npm test
npx nyc mocha
```

Both wrap the runner and produce an Istanbul-style `coverage/coverage-final.json` (c8) or LCOV/`json-summary` (nyc via reporters), which is picked up automatically.

### Monorepos

Point `fileCoverage.coverageFiles` at each package's report, or use a glob:

```json
{ "fileCoverage.coverageFiles": ["packages/*/coverage/lcov.info"] }
```

Every workspace folder is scanned, and reports that describe the same file are merged with per-line data taking priority.

---

## How coverage is matched to your file

Different tools write wildly different path styles for the same file: Jest writes absolute paths, LCOV writes project-relative paths, V8 writes `file:///` URLs. File Coverage Insight normalises all of them and resolves the open file in this order:

1. exact match after canonicalisation,
2. case-insensitive match,
3. path-suffix match (absolute path vs. project-relative path),
4. same file name as a last resort.

When more than one report describes the same file, the entry that carries per-line data is kept. That is why a project with both `coverage-summary.json` and `lcov.info` still gets full line detail.

Implementation details, including the service responsibilities and the parsing rules per format, are documented in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/COVERAGE-FORMATS.md](docs/COVERAGE-FORMATS.md).

---

## Remote Development

The manifest declares `extensionKind: ["workspace"]`, so the extension runs where your files are, not on the UI side. That makes it work over:

- Remote SSH
- WSL
- Dev containers
- GitHub Codespaces

Coverage reports must exist on disk in the remote workspace. In virtual workspaces that do not expose the coverage folder, the extension is inactive, as declared in `capabilities.virtualWorkspaces`. Workspace trust is respected everywhere: reading reports is always allowed, while running a configured test command waits until the workspace is trusted.

---

## Screenshots

### Install from the Extensions view

![Install File Coverage Insight](docs/screenshots/01-marketplace-install.png)

### Coverage and the error-log buttons in the editor title

![Coverage overview with email and show-log buttons](docs/screenshots/02-coverage-overview.png)

### Open the error and failure log panel

![Error and failure log panel](docs/screenshots/03-error-log-panel.png)

### Email the recorded logs

**Email Logs** opens your default mail client with the report pre-filled and addressed to the maintainer.

![Email error logs](docs/screenshots/04-email-logs.png)

### Export the full report

**Export Logs** saves the complete report as a `.log` file that you can attach to an email or a GitHub issue.

![Export error logs](docs/screenshots/05-export-logs.png)

### Reach the log actions from the coverage quick pick

![Coverage quick actions including log actions](docs/screenshots/06-quick-actions.png)

---

## Changelog

See [CHANGELOG.md](./CHANGELOG.md) for release history and updates.

### Latest Release

**1.1.0** added error and failure log capture, the **Error & failure logs** panel, **Email Error Logs**, **Export Error Logs**, **Clear Error Logs**, editor-title buttons, quick-pick actions, and the documentation screenshots above.

Check the [releases page](https://github.com/malikrajat/file-coverage-insight/releases) for the most recent version and changes.

---

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

**TL;DR:** You can use this extension freely in commercial and personal projects.

### MIT License Summary

**You can:**

- Use commercially
- Modify the code
- Distribute
- Use privately

**You must:**

- Include the license and copyright notice

**You cannot:**

- Hold the author liable

---

## FAQ

<details>
<summary><strong>What exactly does File Coverage Insight measure?</strong></summary>

It does not measure anything at runtime. It reads the coverage report your test runner already
wrote and maps each file entry onto the file open in the editor. It reports **lines**,
**functions**, **branches** and **statements**, using the per-line detail that LCOV and Istanbul
JSON carry when those formats are available.

</details>

<details>
<summary><strong>Does it run my tests?</strong></summary>

Only if you ask it to. `fileCoverage.enableFileCoverage` is `false` by default, so opening a file
just reads the reports. Set it to `true` (optionally with `runTestsCommand`) if you want the
extension to execute tests for the file you are viewing.

</details>

<details>
<summary><strong>Does it need a test-runner plugin or a configuration file?</strong></summary>

**No.** There is no Jest/Vitest/Karma plugin to install and no extension-specific config file. If
`coverage/lcov.info` or `coverage/coverage-final.json` exists at the workspace root, coverage
appears immediately after installation. Point `fileCoverage.coverageFiles` somewhere else if your
reports live in another folder or follow a glob.

</details>

<details>
<summary><strong>Which frameworks and report formats are supported?</strong></summary>

Jest, Vitest, Karma/Angular, Jasmine and Mocha are detected automatically. The parsers understand
Istanbul `coverage-final.json`, LCOV, Jest `coverage-summary.json`, Node's V8 report and HTML
reports with embedded `window.__coverage__`. Only Istanbul JSON and LCOV carry per-line data, so
they are the best choice for hover detail and gutters.

</details>

<details>
<summary><strong>Does it work with Karma's watch mode?</strong></summary>

**Yes**, as a reader. Karma rewrites its report on each run and the extension picks the new numbers
up on refresh or save. Angular projects are deliberately kept read-only by default because Karma
cannot target a single component.

</details>

<details>
<summary><strong>Does it support Java, Python or .NET?</strong></summary>

**No.** Coverage formats such as JaCoCo and Cobertura are not parsed yet, and only TypeScript and
JavaScript editors are annotated. The [roadmap](#roadmap) lists additional parsers as planned work.

</details>

<details>
<summary><strong>Does it send data anywhere or need a backend?</strong></summary>

**No.** All parsing and matching happens locally. The extension contains no network code and does
not upload anything on its own. Error and failure logs stay on your machine until you explicitly
choose **Email Error Logs** (which opens your own email client) or **Export Error Logs** (which
writes a file you control).

</details>

<details>
<summary><strong>What does telemetry collect?</strong></summary>

Telemetry is **off by default**. When you enable `fileCoverage.telemetryEnabled`, the extension
keeps anonymous counters (activation count, parse-error count, detected frameworks) in VS Code's
local extension storage. Nothing is transmitted. _File Coverage: Show Telemetry Information_ shows
what is stored and lets you clear it.

</details>

<details>
<summary><strong>Why is coverage missing for a file?</strong></summary>

Coverage has not been generated for that file yet, or the file is not mentioned in the report. Hover
the file or click the status bar item: the extension names the command to run for your detected
framework and lists the report paths it searched. The most common causes are that no coverage run
has happened yet, that the file is not imported by any test, or that it is excluded (`.test.`,
`.spec.`, `.d.ts`, `node_modules`).

</details>

<details>
<summary><strong>Why do percentages appear but hover and gutters stay empty?</strong></summary>

Your report is aggregate-only (`coverage-summary.json`). Add a line-level reporter — `json` for
Jest/Istanbul, or `lcov` — so `coverage-final.json` or `lcov.info` is written. Percentages, colours
and the hover summary still work without it; only per-line detail needs the richer report.

</details>

<details>
<summary><strong>Why does coverage look stale after a test run?</strong></summary>

Run _File Coverage: Refresh Coverage_ (`Ctrl+Alt+C`). With `refreshOnSave` enabled, it also refreshes
whenever you save a file. Reports are cached for 30 seconds, so the next read picks up the new file.

</details>

<details>
<summary><strong>Why is coverage wrong for a file with the same name in another folder?</strong></summary>

The report does not contain an absolute path for the file, so name matching was used. Point
`fileCoverage.coverageFiles` at a report that contains full paths (`coverage-final.json` is the most
precise). The matching order is exact path, case-insensitive path, path suffix, then basename.

</details>

<details>
<summary><strong>Does it slow down my editor?</strong></summary>

Reports are parsed once and cached for 30 seconds, editor updates are debounced, and gutter
decorations are capped at 500 lines per category. Keeping `enableFileCoverage` off avoids starting
test processes entirely.

</details>

<details>
<summary><strong>Does it work over Remote SSH, WSL, dev containers or Codespaces?</strong></summary>

**Yes.** The extension declares `extensionKind: ["workspace"]`, so it runs where your files are, not
on the UI side. The coverage folder must be on disk in that workspace.

</details>

<details>
<summary><strong>Is this extension free for commercial use?</strong></summary>

**Yes.** Licensed under **MIT** — use it in commercial products, SaaS applications and enterprise
projects. You only need to retain the copyright notice. See the [License](#license) section.

</details>

---

## Performance Optimization

### Optimization Tips

#### 1. Keep the Read-Mostly Default

```jsonc
// .vscode/settings.json
{
    "fileCoverage.enableFileCoverage": false,
}
```

Opening and saving a file then reads the reports on disk. No test process, no terminal and no
watch loop is involved unless you explicitly opt in.

#### 2. Prefer Reports With Per-Line Data

```jsonc
{
    "fileCoverage.coverageFiles": ["coverage/coverage-final.json", "coverage/lcov.info"],
}
```

These two formats carry line detail, so the extension does not need to fall back to aggregate
percentages. Put the most precise report first for clarity, although merging always keeps the entry
with line data regardless of order.

#### 3. Exclude Noise Before It Reaches the Reporter

```jsonc
{
    "fileCoverage.excludePatterns": [
        "**/*.d.ts",
        "**/node_modules/**",
        "**/*.test.*",
        "**/*.spec.*",
        "**/generated/**",
    ],
}
```

Excluded files are skipped before parsing, decoration or hover work begins.

#### 4. Tune Decorations for Large Files

```jsonc
{
    "fileCoverage.gutterDecorations": false,
}
```

Gutter marks are capped at 500 lines per category and applied through two decoration types. Turning
them off keeps very large files light while the status bar and hover keep working.

#### 5. Point Monorepos at the Right Reports

```jsonc
{
    "fileCoverage.coverageFiles": [
        "packages/*/coverage/coverage-final.json",
        "packages/*/coverage/lcov.info",
    ],
}
```

Each workspace folder is scanned once; a glob avoids probing a long list of paths that do not exist.

#### 6. Keep the Log Level Quiet in Daily Use

```jsonc
{
    "fileCoverage.logLevel": "info",
}
```

Use `debug` only while investigating discovery, parsing, merging or framework detection; the
**File Coverage** output channel then explains every decision step by step.

### Performance characteristics

| Concern                               | Mitigation                                                                                   |
| ------------------------------------- | -------------------------------------------------------------------------------------------- |
| Re-reading reports on every keystroke | 250 ms debounce + 30 s cache                                                                 |
| Large reports                         | Parsing is single-pass; only aggregated metrics are retained per file                        |
| Decoration cost                       | Capped at 500 lines per category, applied through one decoration type each                   |
| Memory                                | Cache trimmed above 1000 entries; `lines.details` is dropped when a format cannot provide it |
| Hover latency                         | In-memory map lookup, no filesystem access                                                   |
| Optional test execution               | 2 s per-file debounce, 30 s timeout, temporary report cleaned up afterwards                  |

---

## Testing the Extension

### Unit and integration tests

```bash
npm test              # typecheck + lint + the full Jest suite
npm run test:coverage # Jest with the coverage thresholds in jest.config.js
npm run test:ci       # single-process Jest for constrained environments
npm run ci:quality    # Biome check + format check + typecheck
```

The suite runs **199 tests across 14 suites**, including a real activation smoke test that drives
`activate()` against the repository's own coverage report, plus focused suites for parsing, path
mapping, framework detection, caching, hover, status bar, decorations, error handling and the
real-time executor.

Parsers are intentionally pure, which makes them easy to test without a VS Code instance:

```ts
import { CoverageParser } from '../parsers/CoverageParser';

const parser = new CoverageParser();
const files = parser.parseLcovCoverage(`
SF:src/math.ts
DA:1,1
DA:2,0
end_of_record
`);

const coverage = [...files.values()][0];

expect(coverage?.lines.details).toEqual([
    { line: 1, count: 1, covered: true },
    { line: 2, count: 0, covered: false },
]);
```

### End-to-end smoke testing

The activation smoke test loads the real `activate()` entry point with a mocked `vscode` module,
points it at real report fixtures, and asserts that the status bar, hover provider, gutter
decorations and multi-report merge all behave. It is part of the normal Jest run, so `npm test`
covers the integration path without launching a second VS Code window.

For a manual check, press **F5** and choose _Run Extension_, open a workspace with a `coverage/`
folder, and watch the status bar, hover and gutter. Set `fileCoverage.logLevel` to `debug` and open
the **File Coverage** output channel to follow discovery and merging.

---

## Migration Guide

### From Checking Coverage by Hand

| Manual approach                                  | File Coverage Insight                                          |
| ------------------------------------------------ | -------------------------------------------------------------- |
| Opening `lcov-report/index.html` after every run | Per-file metrics in the status bar, no browser tab             |
| Searching the HTML report for the open file      | Automatic path matching against the file in the editor         |
| Guessing which lines are uncovered               | Gutter marks and per-line hover execution counts               |
| Repeating the same threshold judgement by eye    | Configurable red/yellow thresholds with colour-coded output    |
| Copying numbers into a ticket                    | Export the error/failure log report, or share the HTML report  |
| Adding a test-runner plugin to surface coverage  | None; the extension reads the report the runner already writes |

### From 1.0.0 to 1.1.0

Version 1.1.0 is additive. No setting was removed or renamed.

- Error and failure events are now persisted separately from the **File Coverage** output channel
  and shown in the **Error & failure logs** panel.
- **Email Error Logs**, **Export Error Logs** and **Clear Error Logs** were added, along with
  editor-title buttons and quick-pick entries.
- Documentation screenshots were added under `docs/screenshots/`.

### From Single-Report Setups

Early setups often listed only `coverage/lcov.info` or only `coverage/coverage-summary.json`. The
default list now includes `coverage-final.json` first because it carries complete line, statement,
function and branch data. If you have an explicit `coverageFiles` list, add a line-level report:

```jsonc
{
    "fileCoverage.coverageFiles": ["coverage/coverage-final.json", "coverage/lcov.info"],
}
```

If you previously relied on the extension running tests on every open, set
`fileCoverage.enableFileCoverage` to `true`; the default is now `false` so opening a file is instant.

---

## Troubleshooting

### Common Issues

#### Issue: coverage does not appear at all

```jsonc
// Check the chain in order:
{
    "fileCoverage.enableFileCoverage": false, // reading reports is enough
    "fileCoverage.showInStatusBar": true,
    "fileCoverage.coverageFiles": ["coverage/coverage-final.json", "coverage/lcov.info"],
    "fileCoverage.logLevel": "debug",
}
```

Open the Output panel and select the **File Coverage** channel. The log lists every report path that
was probed, whether it was parsed, and how the framework was detected. The usual causes are that no
coverage report exists yet, or that the report lives outside the paths in `fileCoverage.coverageFiles`.

#### Issue: it says “No Coverage”

Coverage has not been generated for this file yet. Hover the file or click the status bar item: the
extension names the command to run for your detected framework (for example `npx jest --coverage`)
and lists the report paths it searched. The most common causes are that no coverage run has happened
yet, that the file is not imported by any test, or that it is excluded (`.test.`, `.spec.`, `.d.ts`,
`node_modules`).

#### Issue: percentages appear but hover and gutters are empty

Your report is aggregate-only (`coverage-summary.json`). Add a line-level reporter — `json` for
Jest/Istanbul, or `lcov` — so `coverage-final.json` or `lcov.info` is written.

#### Issue: coverage looks stale after a test run

Run _File Coverage: Refresh Coverage_ (`Ctrl+Alt+C`). With `refreshOnSave` enabled it also refreshes
whenever you save. Reports are cached for 30 seconds.

#### Issue: coverage is wrong for a file with the same name in another folder

The report does not contain an absolute path for the file, so name matching was used. Point
`fileCoverage.coverageFiles` at a report that contains full paths (`coverage-final.json` is the most
precise).

#### Issue: nothing happens, and the log says “Skipping file outside workspace”

The extension only annotates files inside the opened workspace folder(s). Open the project root, not
a single file.

#### Issue: a test command is blocked

The workspace is not trusted. The extension always reads and displays coverage, but
`fileCoverage.runTestsCommand` and `fileCoverage.enableFileCoverage` are restricted until you trust
the workspace. Use the trust prompt or **Workspaces: Manage Workspace Trust**.

#### Issue: debugging shows a stale extension

Debug builds come from `npm run build:dev`; press `Ctrl+R` in the Extension Development Host window
after changing source.

#### Issue: something failed and you want to report it

Run _File Coverage: Show Error Logs_ to see only the error/failure events, then use **Email Logs** to
open a pre-filled email to the maintainer or **Export Logs** to save the full report and attach it to
an issue.

---

## Privacy and Telemetry

All parsing and matching happens locally. The extension contains no network code and does not upload anything on its own. Error and failure logs are stored locally; they leave your machine only when you explicitly choose **Email Error Logs** (which opens your own email client) or **Export Error Logs** (which writes a file you control).

Telemetry is **off by default**. When you enable `fileCoverage.telemetryEnabled`, the extension keeps anonymous counters (activation count, parse-error count, detected frameworks) in VS Code's local extension storage, which you can inspect or clear at any time with _File Coverage: Show Telemetry Information_.

Workspace trust is respected: coverage reports are always read and displayed, but the test-running features (`fileCoverage.enableFileCoverage` and `fileCoverage.runTestsCommand`) stay disabled until a workspace is trusted.

---

## Reference: Commands, Settings & Outputs

### Commands

| Command                           | Keybinding                 | What it does                                    |
| --------------------------------- | -------------------------- | ----------------------------------------------- |
| `fileCoverage.refreshCoverage`    | `Ctrl+Alt+C` / `Cmd+Alt+C` | Re-read reports and refresh the editor          |
| `fileCoverage.showQuickActions`   | `Ctrl+Alt+Shift+C`         | Open the coverage quick pick                    |
| `fileCoverage.toggleCoverage`     | —                          | Show or hide the status bar item                |
| `fileCoverage.showNoCoverageHelp` | —                          | Explain why a file has no coverage              |
| `fileCoverage.runTests`           | —                          | Run the configured test command and refresh     |
| `fileCoverage.showFrameworkInfo`  | —                          | Show framework detection signals and confidence |
| `fileCoverage.showTelemetryInfo`  | —                          | Show or clear locally stored counters           |
| `fileCoverage.emailErrorLogs`     | —                          | Email the recorded error/failure logs           |
| `fileCoverage.showErrorLogs`      | —                          | Open the error and failure log panel            |
| `fileCoverage.exportErrorLogs`    | —                          | Export the full error log report                |
| `fileCoverage.clearErrorLogs`     | —                          | Clear the error logs and the output channel     |

### Settings

| Setting                                  | Type      | Default                             | Description                                                       |
| ---------------------------------------- | --------- | ----------------------------------- | ----------------------------------------------------------------- |
| `fileCoverage.coverageFiles`             | `array`   | four default reports                | Report paths or globs, relative to each workspace folder          |
| `fileCoverage.preferredMetric`           | `enum`    | `"lines"`                           | Status bar metric: `lines`, `functions`, `branches`, `statements` |
| `fileCoverage.thresholds`                | `object`  | `{ red: 50, yellow: 80 }`           | Colour cut-offs                                                   |
| `fileCoverage.refreshOnSave`             | `boolean` | `true`                              | Re-read reports on save                                           |
| `fileCoverage.showInStatusBar`           | `boolean` | `true`                              | Show the status bar item                                          |
| `fileCoverage.runTestsCommand`           | `string`  | `""`                                | Custom test command; `${file}` is the workspace-relative path     |
| `fileCoverage.enableFileCoverage`        | `boolean` | `false`                             | Run tests for the open file                                       |
| `fileCoverage.coverageOnFileOpen`        | `boolean` | `true`                              | Update on open (when test execution is enabled)                   |
| `fileCoverage.coverageOnFileChange`      | `boolean` | `true`                              | Update on edit, debounced (when test execution is enabled)        |
| `fileCoverage.excludePatterns`           | `array`   | declarations, tests, `node_modules` | Files never processed                                             |
| `fileCoverage.disableRealTimeForAngular` | `boolean` | `true`                              | Keep Angular projects read-only                                   |
| `fileCoverage.gutterDecorations`         | `boolean` | `false`                             | Gutter and overview-ruler marks                                   |
| `fileCoverage.autoDetectFramework`       | `boolean` | `true`                              | Detect the test framework                                         |
| `fileCoverage.telemetryEnabled`          | `boolean` | `false`                             | Anonymous local-only counters                                     |
| `fileCoverage.logLevel`                  | `enum`    | `"info"`                            | `error`, `warn`, `info`, `debug`                                  |

### Outputs

| Output                           | Kind             | Description                                                      |
| -------------------------------- | ---------------- | ---------------------------------------------------------------- |
| Status bar item                  | Editor UI        | Preferred metric, framework, colour and full tooltip             |
| Hover                            | Editor UI        | Per-line status, execution count and all four file metrics       |
| Gutter and overview ruler        | Editor UI        | Uncovered and barely executed lines                              |
| Editor-title badge and buttons   | Editor UI        | Coverage badge, refresh, quick actions, email and log buttons    |
| **File Coverage** output channel | Diagnostics      | Discovery, parsing, merging, detection and error decisions       |
| **Error & failure logs** panel   | Diagnostics      | Persisted errors and failed runs with email/export/clear actions |
| Coverage HTML report             | External browser | Opened by the _Open Coverage Report_ quick action                |
| Exported error log file          | Local file       | Timestamped `.log` report for a ticket or an email               |

Full reference: **[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)** and **[docs/COVERAGE-FORMATS.md](./docs/COVERAGE-FORMATS.md)**.

---

## Best Practices

### 1. Keep One Source of Truth per Workspace

```jsonc
// .vscode/settings.json
{
    "fileCoverage.coverageFiles": ["coverage/coverage-final.json", "coverage/lcov.info"],
}
```

Commit the workspace setting so every contributor reads the same reports. Prefer a line-level format
when you want hover and gutter detail.

### 2. Generate Coverage in CI, Read It Locally

```yaml
# .github/workflows/ci.yml (excerpt)
- run: npm test -- --coverage
- uses: actions/upload-artifact@v4
  with:
      name: coverage
      path: coverage/
```

Developers can download the report or regenerate it locally; the extension only reads what is on
disk, so it never competes with the test runner.

### 3. Tune Thresholds per Project

```jsonc
{
    "fileCoverage.thresholds": { "red": 70, "yellow": 90 },
    "fileCoverage.preferredMetric": "branches",
}
```

Raise the bar where the team agrees; keep the default 50/80 where the codebase is still catching up.

### 4. Declare Report Paths for Monorepos

```jsonc
{
    "fileCoverage.coverageFiles": [
        "packages/*/coverage/coverage-final.json",
        "packages/*/coverage/lcov.info",
    ],
}
```

Globs keep the setting short and pick up new packages without another edit.

### 5. Respect Trust and Privacy

Reports are always read locally. Test execution waits for workspace trust, and telemetry stays off
until you enable it. Leave both defaults alone on shared or untrusted machines.

---

## Documentation Index

- **[Quick Reference](./QUICK_REFERENCE.md)** - Commands, settings, report paths and fixes on one page
- **[Architecture](./docs/ARCHITECTURE.md)** - Activation, runtime flow, data model, services and error policy
- **[Coverage Formats](./docs/COVERAGE-FORMATS.md)** - Exact parsing rules for every report and how to add one
- **[Configuration](#settings)** - Every setting, its default and when to change it
- **[Commands](#commands-and-keybindings)** - Every command, keybinding and menu entry
- **[Framework Setup](#framework-setup)** - Jest, Vitest, Angular, c8, nyc and monorepo recipes
- **[Matching Model](#how-coverage-is-matched-to-your-file)** - Canonicalisation, path matching and merging
- **[Remote Development](#remote-development)** - SSH, WSL, containers and Codespaces behaviour
- **[Performance](#performance-optimization)** - Caching, debouncing, decoration caps and opt-in execution
- **[Migration](#migration-guide)** - Upgrade notes and the shape of the current release
- **[Troubleshooting](#troubleshooting)** - Common failures and their causes
- **[Contributing](./CONTRIBUTING.md)** - Setup, scripts, tests, commits and release process
- **[Project Structure](./PROJECT_STRUCTURE.md)** - File map, build pipeline and packaging
- **[Changelog](./CHANGELOG.md)** - Release history and changes

---

## Statistics

[![Marketplace](https://img.shields.io/visual-studio-marketplace/v/RajatMalik.file-coverage-insight?label=marketplace)](https://marketplace.visualstudio.com/items?itemName=RajatMalik.file-coverage-insight)
[![Installs](https://img.shields.io/visual-studio-marketplace/d/RajatMalik.file-coverage-insight?label=installs)](https://marketplace.visualstudio.com/items?itemName=RajatMalik.file-coverage-insight)
[![Rating](https://img.shields.io/visual-studio-marketplace/r/RajatMalik.file-coverage-insight?label=rating)](https://marketplace.visualstudio.com/items?itemName=RajatMalik.file-coverage-insight)
[![GitHub issues](https://img.shields.io/github/issues/malikrajat/file-coverage-insight.svg)](https://github.com/malikrajat/file-coverage-insight/issues)
[![GitHub stars](https://img.shields.io/github/stars/malikrajat/file-coverage-insight.svg?style=social)](https://github.com/malikrajat/file-coverage-insight/stargazers)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/malikrajat/file-coverage-insight/blob/main/LICENSE)

---

## Support This Project

If **File Coverage Insight** has helped you read coverage without leaving the editor, please consider
giving it a star!

**Why star this repo?**

- Help other developers discover a lightweight, local-first coverage viewer
- Support continued development and improvements
- Show appreciation for free, quality tools
- Boost visibility in the VS Code community
- Encourage more open-source contributions
- Help other developers find quality tools

### **Want More Quality Extensions?**

This is just one of several tools I have built. **[Explore my other projects](https://github.com/malikrajat?tab=repositories)** that might solve your next challenge:

- **Developer tools** for everyday workflows
- **UI components** for better user experiences
- **Performance tools** for optimization
- **Mobile-friendly solutions** for responsive apps

**Found them helpful?** A star on each repository you find useful helps tremendously! It takes just one click but means the world to open-source maintainers.

[![GitHub](https://img.shields.io/badge/View_All_Repositories-181717?logo=github)](https://github.com/malikrajat?tab=repositories)
[![GitHub followers](https://img.shields.io/github/followers/malikrajat?style=social)](https://github.com/malikrajat)
[![GitHub stars](https://img.shields.io/github/stars/malikrajat/file-coverage-insight?style=social)](https://github.com/malikrajat/file-coverage-insight/stargazers)

---

## Support and Community

### Getting Help

Need assistance? Here is where to look.

| Support Channel  | Link                                                                                                   | Best For                     |
| ---------------- | ------------------------------------------------------------------------------------------------------ | ---------------------------- |
| Bug Reports      | [Report a Bug](https://github.com/malikrajat/file-coverage-insight/issues/new)                         | Technical issues             |
| Feature Requests | [Request a Feature](https://github.com/malikrajat/file-coverage-insight/issues/new?labels=enhancement) | New features                 |
| Documentation    | [Quick Reference](./QUICK_REFERENCE.md)                                                                | Commands, settings and fixes |
| Email            | [mr.rajatmalik@gmail.com](mailto:mr.rajatmalik@gmail.com?subject=File%20Coverage%20Insight%20Support)  | Direct support               |

### Documentation

- [GitHub Repository](https://github.com/malikrajat/file-coverage-insight)
- [Marketplace Listing](https://marketplace.visualstudio.com/items?itemName=RajatMalik.file-coverage-insight)
- [Architecture](./docs/ARCHITECTURE.md)
- [Coverage Formats](./docs/COVERAGE-FORMATS.md)
- [Changelog](https://github.com/malikrajat/file-coverage-insight/blob/main/CHANGELOG.md)

### Community

- Star the repository to show support
- Watch for updates and new releases
- Share your use cases and feedback
- Contribute code, documentation or coverage-format parsers

### Stay Updated

- Follow the project on [GitHub](https://github.com/malikrajat/file-coverage-insight)
- Star the repository for updates
- Watch for new releases

---

## Acknowledgements

This extension was built to keep file-level coverage visible without adding a vendor, a dashboard or
a network hop.

Special thanks to:

- **The test-runner community** — Jest, Vitest, Karma, c8, nyc and Istanbul for the report formats
  this extension reads
- **Contributors** — for making the extension better with every issue and pull request
- **Everyone reading coverage in a browser tab** — for reminding us that the fastest coverage tool is
  the one already open in the editor

---

## Other Libraries

### UI Components

| Library                            | Description                                                                                     | npm Link                                                                                                                          |
| ---------------------------------- | ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| **@codewithrajat/rm-ng-drop**      | Angular 22 file drop, file preview and searchable dropdown with signals and zone-less rendering | [![npm](https://img.shields.io/npm/v/@codewithrajat/rm-ng-drop.svg)](https://www.npmjs.com/package/@codewithrajat/rm-ng-drop)     |
| **rm-range-slider**                | Lightweight two-thumb range slider with tooltips and color customization                        | [![npm](https://img.shields.io/npm/v/rm-range-slider.svg)](https://www.npmjs.com/package/rm-range-slider)                         |
| **rm-ng-range-slider**             | Angular-specific version of the dual range slider                                               | [![npm](https://img.shields.io/npm/v/rm-ng-range-slider.svg)](https://www.npmjs.com/package/rm-ng-range-slider)                   |
| **rm-carousel**                    | Simple, responsive carousel component                                                           | [![npm](https://img.shields.io/npm/v/rm-carousel.svg)](https://www.npmjs.com/package/rm-carousel)                                 |
| **rm-image-slider**                | Minimal image slider with smooth transitions                                                    | [![npm](https://img.shields.io/npm/v/rm-image-slider.svg)](https://www.npmjs.com/package/rm-image-slider)                         |
| **rm-ng-star-rating**              | Configurable Angular star rating component with readonly mode                                   | [![npm](https://img.shields.io/npm/v/rm-ng-star-rating.svg)](https://www.npmjs.com/package/rm-ng-star-rating)                     |
| **@codewithrajat/rm-ng-typeahead** | Angular autocomplete/typeahead component with search suggestions and keyboard navigation        | [![npm](https://img.shields.io/npm/v/@codewithrajat/rm-ng-typeahead.svg)](https://www.npmjs.com/package/@codewithrajat/rm-ng-typeahead) |
| **@codewithrajat/rm-ng-editor**    | Rich text editor component for Angular applications with customizable toolbar support           | [![npm](https://img.shields.io/npm/v/@codewithrajat/rm-ng-editor.svg)](https://www.npmjs.com/package/@codewithrajat/rm-ng-editor) |
| **@codewithrajat/universal-document-viewer**    | Rich text editor component for Angular applications with customizable toolbar support           | [![npm](https://img.shields.io/npm/v/@codewithrajat/universal-document-viewer.svg)](https://www.npmjs.com/package/@codewithrajat/universal-document-viewer) |
| **@codewithrajat/universal-player** | Framework-agnostic universal media player for video, audio, images and embeds. One headless TypeScript core, one `<universal-player>` web component and adapters for React, Vue, Angular, Svelte 4 and Svelte 5. Automatic engine selection across native, HLS, DASH, YouTube, Vimeo, generic embed and chunked playback. **Zero runtime dependencies, tree-shakeable, ESM-only** — built-in captions, quality, chapters, playlists, surveys, theming, i18n, keyboard shortcuts and WCAG 2.2 AA-oriented markup. |  [![npm](https://img.shields.io/badge/npm-0.0.1-blue?logo=npm)](https://www.npmjs.com/package/@codewithrajat/universal-player) |

---

### Monitoring & Diagnostics

| Library                        | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Link                                                                                                                            |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| **@codewithrajat/rm-logvault** | Offline-first browser error tracking, logging and one-file diagnostics export. Redacts PII before writing, stores in IndexedDB, uploads only to your own endpoint. **Zero dependencies, tree-shakeable, framework-agnostic** — React, Vue, Angular, axios and TanStack Query adapters included.| [![npm](https://img.shields.io/npm/v/@codewithrajat/rm-logvault.svg)](https://www.npmjs.com/package/@codewithrajat/rm-logvault) |
| **@codewithrajat/tracepulse**  | Zero-dependency API request monitoring, timing and performance observability. Instruments `fetch()` and XHR automatically, measures queue, time-to-response, response-body and UI-render phases, classifies warning/critical thresholds and prints colour-coded console reports or self-contained HTML/JSON exports — no backend, agent or account. **Zero dependencies, tree-shakeable, framework-agnostic** — React, Angular, Vue, Svelte, Node and edge-runtime recipes included. | [![npm](https://img.shields.io/badge/npm-1.0.0-blue?logo=npm)](https://www.npmjs.com/package/@codewithrajat/tracepulse)         |
| **@codewithrajat/runtime-debug-panel** | Framework-independent runtime diagnostics overlay for browser JavaScript. A Lit/Web Components floating panel in Shadow DOM with an Overview tab (this tab's JavaScript heap, event-loop-derived CPU estimate, origin storage, fourteen-day local trends) and a TracePulse tab listing live request timings from the optional `@codewithrajat/tracepulse` peer. Powered by a headless runtime core: lifecycle controller, strictly serial sampling engine, collector registry, bounded frozen snapshot store and capability detection. **Explicit ESM subpath exports, tree-shakeable, no backend, agent or account.** | [![npm](https://img.shields.io/npm/v/@codewithrajat/runtime-debug-panel.svg)](https://www.npmjs.com/package/@codewithrajat/runtime-debug-panel) |

---

### PDF & Export Libraries

| Library                                | Description                                                                        | npm Link                                                                                                                                        |
| -------------------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| **rm-ng-export-to-csv**                | Export JSON data to CSV with zero dependencies                                     | [![npm](https://img.shields.io/npm/v/rm-ng-export-to-csv.svg)](https://www.npmjs.com/package/rm-ng-export-to-csv)                               |
| **@codewithrajat/rm-ng-pdf-export**    | Image-based PDF export tool for Angular applications                               | [![npm](https://img.shields.io/npm/v/@codewithrajat/rm-ng-pdf-export.svg)](https://www.npmjs.com/package/@codewithrajat/rm-ng-pdf-export)       |
| **@codewithrajat/rm-ng-structure-pdf** | Generate structured PDFs for reports, invoices, or documents                       | [![npm](https://img.shields.io/npm/v/@codewithrajat/rm-ng-structure-pdf.svg)](https://www.npmjs.com/package/@codewithrajat/rm-ng-structure-pdf) |
| **@codewithrajat/rm-ng-pdf-viewer**    | Angular PDF viewer component with zoom, navigation, and document rendering support | [![npm](https://img.shields.io/npm/v/@codewithrajat/rm-ng-pdf-viewer.svg)](https://www.npmjs.com/package/@codewithrajat/rm-ng-pdf-viewer)       |

---

### Chrome Extension

| Library                | Description                                                          | Link                                                                                                                                    |
| ---------------------- | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| **quickocr**           | Chrome extension that extracts text from images using OCR technology | [![GitHub](https://img.shields.io/badge/GitHub-Repository-blue?logo=github)](https://github.com/malikrajat/quickocr/releases)           |
| **readLoude**          | Chrome extension that reads web pages aloud, e.g. articles           | [![GitHub](https://img.shields.io/badge/GitHub-Repository-blue?logo=github)](https://github.com/malikrajat/readLoude/releases)          |
| **ai-assistant-reply** | AI Chrome extension to auto-generate replies on LinkedIn posts       | [![GitHub](https://img.shields.io/badge/GitHub-Repository-blue?logo=github)](https://github.com/malikrajat/ai-assistant-reply/releases) |

---

### VS Code Extension

| Library                   | Description                                                                                         | Link                                                                                                                                                                                                                                                                                                                                     |
| ------------------------- | --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **dead-css-cleaner**      | VS Code extension for identifying and cleaning unused CSS styles                                    | [![Install](https://img.shields.io/badge/Install-VS_Code-007ACC?logo=visualstudiocode&logoColor=white)](https://marketplace.visualstudio.com/items?itemName=RajatMalik.dead-css-cleaner) [![GitHub](https://img.shields.io/badge/GitHub-Repository-blue?logo=github)](https://github.com/malikrajat/dead-css-cleaner/releases)           |
| **file-coverage-insight** | VS Code extension for automatically generated component file coverage on open                       | [![Install](https://img.shields.io/badge/Install-VS_Code-007ACC?logo=visualstudiocode&logoColor=white)](https://marketplace.visualstudio.com/items?itemName=RajatMalik.file-coverage-insight) [![GitHub](https://img.shields.io/badge/GitHub-Repository-blue?logo=github)](https://github.com/malikrajat/file-coverage-insight/releases) |
| **npmDepScript**          | Run npm scripts and review outdated, deprecated and vulnerable dependencies without leaving VS Code | [![Install](https://img.shields.io/badge/Install-VS_Code-007ACC?logo=visualstudiocode&logoColor=white)](https://marketplace.visualstudio.com/items?itemName=RajatMalik.npm-dep-script) [![GitHub](https://img.shields.io/badge/GitHub-Repository-blue?logo=github)](https://github.com/malikrajat/npmDepScript)                          |
| **CommitWriter** | Generate AI commit messages from your staged Git diff in VS Code — OpenAI, Claude, Gemini, DeepSeek, OpenRouter, Ollama, LM Studio, llama.cpp, vLLM or OpenCode. Keys stay in the OS keychain. Never commits. | [![Install](https://img.shields.io/badge/Install-VS_Code-007ACC?logo=visualstudiocode&logoColor=white)](https://marketplace.visualstudio.com/items?itemName=RajatMalik.commitwriter) [![GitHub](https://img.shields.io/badge/GitHub-Repository-blue?logo=github)](https://github.com/malikrajat/CommitWriter) |

---

### JetBrains Plugin

| Library | Description | Link |
| --- | --- | --- |
| **Commit Generator** | AI commit messages from the files you check in the Commit panel. Works in all JetBrains IDEs with OpenAI, Claude, Gemini, DeepSeek, Ollama and more. Keys stay in the OS keychain. Never commits. | [![Install](https://img.shields.io/badge/Install-JetBrains-000000?logo=jetbrains&logoColor=white)](https://plugins.jetbrains.com/plugin/36380-commit-generator) [![GitHub](https://img.shields.io/badge/GitHub-Repository-blue?logo=github)](https://github.com/malikrajat/commit-generator) |

---

### Desktop Applications - All Platforms

| Library       | Description                                                                       | Link                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **deepwork**  | Cross-platform productivity application for focus sessions and deep work tracking | [![Website](https://img.shields.io/badge/Website-deepwork.rajatmalik.dev-blue?logo=googlechrome&logoColor=white)](https://deepwork.rajatmalik.dev/) [![Web App](https://img.shields.io/badge/Web_App-app.deepwork.rajatmalik.dev-success?logo=googlechrome&logoColor=white)](https://app.deepwork.rajatmalik.dev/) [![GitHub](https://img.shields.io/badge/GitHub-Repository-blue?logo=github)](https://github.com/malikrajat/deepwork/releases) |
| **JsSandbox** | Free, open-source desktop JavaScript playground that runs your code as you type. Node.js, sandboxed browser and hybrid runtimes, TypeScript/JSX, in-app npm and optional bring-your-own-key AI. No account, no telemetry. | [![Website](https://img.shields.io/badge/Website-jsandbox.rajatmalik.dev-blue?logo=googlechrome&logoColor=white)](https://jsandbox.rajatmalik.dev/) [![Download](https://img.shields.io/badge/Download-Windows-success?logo=windows&logoColor=white)](https://jsandbox.rajatmalik.dev/download.html) [![GitHub](https://img.shields.io/badge/GitHub-Repository-blue?logo=github)](https://github.com/malikrajat/JsSandbox) |
| **Snapleaf** | Local-first screenshot studio for Windows 10/11. Press PrtSc, capture a rectangle, circle or freehand lasso, annotate inline or in a full studio editor, then copy, save or share via a local QR link. No account, no telemetry, MIT licensed. | [![Website](https://img.shields.io/badge/Website-snapleaf.rajatmalik.dev-blue?logo=googlechrome&logoColor=white)](https://snapleaf.rajatmalik.dev/) [![Download](https://img.shields.io/badge/Download-Windows_x64-success?logo=windows&logoColor=white)](https://github.com/malikrajat/snapleaf/releases/latest) [![GitHub](https://img.shields.io/badge/GitHub-Repository-blue?logo=github)](https://github.com/malikrajat/snapleaf) |
| **HabitPilot** | Local-first health and habit tracking with consent-gated AI — Tauri v2 desktop app + React/PWA, on-device webcam chew counting, deterministic analytics, and a Fastify AI gateway | [![GitHub](https://img.shields.io/badge/GitHub-Repository-blue?logo=github)](https://github.com/malikrajat/HabitPilot-main/releases) |
---

### Device Detection

| Library                    | Description                                    | npm Link                                                                                                                |
| -------------------------- | ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| **rm-ng-device-detection** | Detect device type, OS, and browser in Angular | [![npm](https://img.shields.io/npm/v/rm-ng-device-detection.svg)](https://www.npmjs.com/package/rm-ng-device-detection) |

---

### Notifications

| Library                                  | Description                                                                                      | npm Link                                                                                                                                            |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| **rm-pushnotify**                        | Lightweight push-style toast notification utility                                                | [![npm](https://img.shields.io/npm/v/rm-pushnotify.svg)](https://www.npmjs.com/package/rm-pushnotify)                                               |
| **@codewithrajat/rm-toast-notification** | Cross-platform toast and desktop notification library for web, Angular, and desktop applications | [![npm](https://img.shields.io/npm/v/@codewithrajat/rm-toast-notification.svg)](https://www.npmjs.com/package/@codewithrajat/rm-toast-notification) |

---

### Layout & Dynamic Rendering

| Library                  | Description                                                                                 | Link                                                                                                                             |
| ------------------------ | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **@codewithrajat/rm-ng-dynamic-layout** | Dynamic layout rendering engine for Angular applications using JSON-driven UI configuration | [![npm](https://img.shields.io/npm/v/@codewithrajat/rm-ng-dynamic-layout.svg)](https://www.npmjs.com/package/@codewithrajat/rm-ng-dynamic-layout) |

---

### Developer Tools & Extensions

| Library                        | Description                                                     | npm Link                                                                                                                        |
| ------------------------------ | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| **rm-colorful-console-logger** | Structured and colorized console logging utility for developers | [![npm](https://img.shields.io/npm/v/rm-colorful-console-logger.svg)](https://www.npmjs.com/package/rm-colorful-console-logger) |

---

### Meta & Personal Branding

| Library         | Description                                                      | npm Link                                                                                          |
| --------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| **about-rajat** | Developer portfolio package for branding and quick personal info | [![npm](https://img.shields.io/npm/v/about-rajat.svg)](https://www.npmjs.com/package/about-rajat) |


---

### Websites & Live Products

| Website | Description | Link |
| --- | --- | --- |
| **rajatmalik.dev** | Personal portfolio and engineering site: role fit, skills, 15+ years of experience, 30+ open-source libraries and tools, talks, selected product work and 150+ technical articles. Hand-written HTML and CSS with **no framework and no build step**, published from GitHub Pages with structured data and plain-text profiles for search engines and AI assistants. | [![Website](https://img.shields.io/badge/Website-rajatmalik.dev-blue?logo=googlechrome&logoColor=white)](https://rajatmalik.dev/) |
| **dailymilk.rajatmalik.dev** | **DailyMilk** — free, installable dairy operations PWA for milk delivery businesses. Tracks milkmen, daily milk entries, milk rates and price lists, purchases and customer payments, then turns them into CSV and PDF reports, with full JSON database export/import and offline support. Built with an **Angular signals** dashboard and Firebase auth/storage; installable on Android, iOS, Windows, macOS and Linux. | [![Website](https://img.shields.io/badge/Website-dailymilk.rajatmalik.dev-blue?logo=googlechrome&logoColor=white)](https://dailymilk.rajatmalik.dev/) |
| **rent.rajatmalik.dev** | **Rents Collections** — a calm, secure workspace for landlords and property managers to keep tenancies, rent schedules and payment reminders in one place instead of scattered across spreadsheets and notes. Responsive React interface with a dark, focused UI. | [![Website](https://img.shields.io/badge/Website-rent.rajatmalik.dev-blue?logo=googlechrome&logoColor=white)](https://rent.rajatmalik.dev/) |
| **metapurge.rajatmalik.dev** | **Remove image metadata** — a calm, private workspace where you drop a photo, see every field it carries (GPS coordinates, camera serial, timestamps, software tags, XMP/IPTC blocks, embedded thumbnails) and strip the ones you choose. Everything runs in the browser: no upload, no account, no server, and JPEG, PNG, WebP, GIF, TIFF, SVG and ICO are rewritten without recompressing a single pixel. Dark, responsive, keyboard-friendly UI with per-field control and a verified result. | [![Website](https://img.shields.io/badge/Website-metapurge.rajatmalik.dev-blue?logo=googlechrome&logoColor=white)](https://metapurge.rajatmalik.dev/) |
| **deepwork.rajatmalik.dev** | **Product site for DeepWork** — the page that explains a free, local-first focus timer, task board and habit tracker, and hands you the download. Angular 22, prerendered at build time into one static `index.html`, so every word reads with JavaScript off and for crawlers that never run it; no router, no lazy loading, no animation library, no component styles. Eight written guides and four legal documents ship as plain static files, every screenshot is a production build of the real app, the visitor count is a first-party beacon, and a 500-assertion audit drives the built page at ten widths. | [![Website](https://img.shields.io/badge/Website-deepwork.rajatmalik.dev-blue?logo=googlechrome&logoColor=white)](https://deepwork.rajatmalik.dev/) |
| **DeepWork** | **Free, open-source, 100% local focus timer, task board and habit tracker** — a Tauri 2 desktop app for Windows, macOS and Linux plus an installable Angular 22 PWA, with SQLite on disk through `tauri-plugin-sql` (localStorage in the browser), fourteen screens covering the Pomodoro timer, Eisenhower matrix, Jira-style task board, day planner, habits, journal, standing reminders and Time by Task, and analysis that is deterministic arithmetic and rules rather than AI; no account, no backend, no telemetry in the desktop build, MIT licensed. Ships five CI-built installers, 1,514 Vitest cases across 106 spec files, 127 Playwright flows, a 90% coverage gate on the logic layer and 17 written feature specs. | [![Web App](https://img.shields.io/badge/Web%20App-app.deepwork.rajatmalik.dev-blue?logo=googlechrome&logoColor=white)](https://app.deepwork.rajatmalik.dev/) |
| **canvas.rajatmalik.dev** | **Canvas Studio** — "Your words, art-directed." | [![Website](https://img.shields.io/badge/Website-canvas.rajatmalik.dev-blue?logo=googlechrome&logoColor=white)](https://canvas.rajatmalik.dev/) |
| **checkrolefit.rajatmalik.dev** | **Role Fit Analyzer** — privacy-first, frontend-only web app that scores a resume against one job posting (0–100, with matched, partial and missing requirements) and builds a truthful, job-specific LaTeX PDF in the browser. No account, no upload server. | [![Website](https://img.shields.io/badge/Website-checkrolefit.rajatmalik.dev-blue?logo=googlechrome&logoColor=white)](https://checkrolefit.rajatmalik.dev/) |
| **jsandbox.rajatmalik.dev** | **JsSandbox** — free, open-source desktop JavaScript playground that runs your code as you type, with a download page for the Windows installer. | [![Website](https://img.shields.io/badge/Website-jsandbox.rajatmalik.dev-blue?logo=googlechrome&logoColor=white)](https://jsandbox.rajatmalik.dev/) |
| **snapleaf.rajatmalik.dev** | **Snapleaf** — free, local-first screenshot studio for Windows 10/11 with inline and studio annotation, auto-numbered steps, pixelate redaction and QR sharing. No account, no telemetry, MIT licensed. | [![Website](https://img.shields.io/badge/Website-snapleaf.rajatmalik.dev-blue?logo=googlechrome&logoColor=white)](https://snapleaf.rajatmalik.dev/) |

---

### All Packages

Browse all my packages:

- [npm: @codewithrajat](https://www.npmjs.com/~codewithrajat)
- [npm: rajatmalik](https://www.npmjs.com/~rajatmalik)
- [GitHub: @malikrajat](https://github.com/malikrajat?tab=repositories)

---

## Author

**Rajat Malik**

Full-Stack Developer and Frontend Architect at Siemens with 14+ years building scalable enterprise platforms, specializing in micro-frontends, AI-native development, React, and Angular.
Author of 15+ open-source libraries and 100+ technical articles, driving innovation through developer-friendly tools, performance optimization, and AI-assisted workflows.

### GET IN TOUCH

- Portfolio:  [rajatmalik.dev](https://rajatmalik.dev)
- Email:      [support@rajatmalik.dev](mailto:support@rajatmalik.dev)
- LinkedIn:   [errajatmalik](https://linkedin.com/in/errajatmalik)
- GitHub:     [@malikrajat](https://github.com/malikrajat)
- npm:        [rajatmalik](https://www.npmjs.com/~rajatmalik)

### SOCIAL PRESENCE

- Threads:    [rajatmalik](https://www.threads.net/@er.rajatmalik)
- Twitter/X:  [rajatmalik](https://x.com/er_rajatmalik)
- BlueSky:    [rajatmalik](http://devrajat.bsky.social)

### CONTENT & WRITING

- Medium:    [rajatmalik](https://medium.com/@codewithrajat)
- Dev.to:    [rajatmalik](https://dev.to/codewithrajat)
- Substack:   [rajatmalik](https://codewithrajat.substack.com)
- Hashnode:   [rajatmalik](https://hashnode.com/@codeswithrajat)

---

<p align="center">
  Made with care and love by <a href="https://rajatmalik.dev">Rajat Malik</a> for the developer community
</p>

<p align="center">
  <a href="https://github.com/malikrajat/file-coverage-insight/stargazers">Star on GitHub</a> •
  <a href="https://marketplace.visualstudio.com/items?itemName=RajatMalik.file-coverage-insight">View on Marketplace</a> •
  <a href="https://github.com/malikrajat/file-coverage-insight/issues">Report Issue</a> •
  <a href="./QUICK_REFERENCE.md">Quick Reference</a>
</p>

<p align="center">
  Made with dedication by <a href="https://rajatmalik.dev">Rajat Malik</a>
</p>
