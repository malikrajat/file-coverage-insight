# Contributing to File Coverage Insight

Thanks for taking the time to contribute. This guide covers everything you need to build, run, test and ship the extension.

## Contents

- [Prerequisites](#prerequisites)
- [Getting started](#getting-started)
- [Script reference](#script-reference)
- [Running the extension](#running-the-extension)
- [Project layout](#project-layout)
- [How the pieces fit together](#how-the-pieces-fit-together)
- [Adding a coverage format](#adding-a-coverage-format)
- [Coding guidelines](#coding-guidelines)
- [Tests](#tests)
- [Commits and pull requests](#commits-and-pull-requests)
- [Release process](#release-process)

## Prerequisites

| Tool    | Version                      | Notes                                                             |
| ------- | ---------------------------- | ----------------------------------------------------------------- |
| Node.js | 18 or newer (20 recommended) | CI runs against 18 and 20                                         |
| npm     | 9 or newer                   | `package-lock.json` is committed, use `npm ci` for clean installs |
| VS Code | 1.74 or newer                | The engine floor declared in `package.json`                       |

No global tooling is required. `vsce` is a dev dependency and the bundle is produced by `esbuild` (already installed).

## Getting started

```bash
cd file-coverage-insight
npm ci            # or: npm install
npm run build     # bundle to dist/extension.js
npm test          # typecheck + lint + Jest suites
```

Then press **F5** in VS Code and choose _Run Extension_. That task runs `npm run build:dev` first, so the Extension Development Host always loads fresh code.

## Script reference

| Script                            | What it does                                                                                                                                                                  |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run build`                   | Produces the minified production bundle in `dist/extension.js`. This is what `vsce` packages.                                                                                 |
| `npm run build:dev`               | Unminified bundle **with source maps** — used by the F5 debug configuration so breakpoints land in the TypeScript sources.                                                    |
| `npm run build:verify`            | Builds, then runs `scripts/verify-build.js`: checks the manifest entry point, loads the bundle with a stubbed `vscode` module and asserts it exports `activate`/`deactivate`. |
| `npm run run:dist`                | Builds a dev bundle and opens VS Code with `--extensionDevelopmentPath`, i.e. runs the built extension outside the debug host.                                                |
| `npm run watch`                   | esbuild in watch mode; run it manually if you prefer not to relaunch the debug host each time.                                                                                |
| `npm run typecheck`               | `tsc --noEmit` — the authoritative type check (strict mode).                                                                                                                  |
| `npm run compile`                 | Legacy: emits type declarations and JS into `out/`. Not part of the shipped package.                                                                                          |
| `npm run lint` / `lint:fix`       | Biome lint over `src/`. Biome's recommended rules are enabled, with documented exceptions in `biome.json`.                                                                    |
| `npm run check` / `check:fix`     | Biome lint **and** format **and** import ordering in one pass — the command CI runs.                                                                                          |
| `npm run format` / `format:check` | Biome formats TypeScript and JSON, Prettier formats Markdown.                                                                                                                 |
| `npm run ci:quality`              | `check` + `format:check` + `typecheck` — everything a pull request must pass.                                                                                                 |
| `npm test`                        | Runs `typecheck` + `lint` + the full Jest suite (via `pretest`).                                                                                                              |
| `npm run test:ci`                 | Jest single-process (`--runInBand`) — use this when the default worker pool is unavailable, for example in constrained sandboxes.                                             |
| `npm run test:coverage`           | Jest with coverage and the thresholds in `jest.config.js`. Those are regression floors measured from the current suite — raise them as coverage improves.                     |
| `npm run package`                 | Builds and produces `file-coverage-insight-<version>.vsix`.                                                                                                                   |
| `npm run package:list`            | `vsce ls` — prints exactly which files will ship.                                                                                                                             |
| `npm run publish`                 | Publishes to the Marketplace (needs a `VSCE_PAT`).                                                                                                                            |

`npm run clean` deletes `dist/` with a cross-platform Node one-liner, so the scripts behave the same on Windows, macOS, Linux and CI.

### Tooling

| Concern                 | Tool                                 | Configuration                                                                |
| ----------------------- | ------------------------------------ | ---------------------------------------------------------------------------- |
| Linting                 | [Biome](https://biomejs.dev)         | `biome.json` (recommended rules, 100 columns, 4-space indent, single quotes) |
| Formatting (TS/JS/JSON) | Biome                                | same file                                                                    |
| Formatting (Markdown)   | Prettier                             | `.prettierrc`                                                                |
| Types                   | TypeScript strict                    | `tsconfig.json`                                                              |
| Tests                   | Jest + ts-jest                       | `jest.config.js`                                                             |
| Editor defaults         | EditorConfig                         | `.editorconfig`                                                              |
| Line endings            | Git attributes, LF in the repository | `.gitattributes`                                                             |
| Build                   | esbuild via npm scripts              | flags live in `package.json`                                                 |

Install the **Biome** extension (recommended in `.vscode/extensions.json`) and set it as the default formatter:

```json
{ "editor.defaultFormatter": "biomejs.biome", "editor.formatOnSave": true }
```

Biome replaced ESLint in this repository: the former `.eslintrc.json` and its dependencies were removed so there is a single linter to reason about.

## Running the extension

### Extension Development Host (recommended)

1. Open this repository in VS Code.
2. Press **F5** and pick _Run Extension_. A second window opens with the extension loaded.
3. In that window, open a project that already has a `coverage/` folder — this repository qualifies, it ships a real report under `coverage/`.
4. Open `src/services/ConfigurationService.ts` (82% lines) or `src/core/CoverageManager.ts` (0% lines) and watch the status bar, hover and gutter.

Set `fileCoverage.logLevel` to `debug` and open the **File Coverage** output channel to follow discovery, parsing, merging and framework detection step by step.

### From a packaged VSIX

```bash
npm run package
code --install-extension file-coverage-insight-1.0.1.vsix
```

### Against your own project

Open a workspace that has a coverage report, or generate one with `npx jest --coverage`, then check that the paths in `fileCoverage.coverageFiles` resolve from that workspace root.

### Automated tests inside VS Code

Do **not** use the _Extension Tests_ launch configuration — it points at an old Mocha harness (`out/test/suite/index`) that no longer exists. Use `npm test`. The suite mocks the `vscode` module (see `src/test/setup.ts`) and includes `src/test/integration/ExtensionSmoke.test.ts`, which drives the real `activate()` against the repository's own coverage report.

## Project layout

```
file-coverage-insight/
├── src/
│   ├── extension.ts                 # Activation entry point, command registration, disposables
│   ├── core/
│   │   └── CoverageManager.ts       # Orchestrator: editor events -> services -> UI
│   ├── parsers/
│   │   └── CoverageParser.ts        # Istanbul / LCOV / V8 / HTML / summary parsers
│   ├── services/
│   │   ├── CoverageProvider.ts      # Finds, parses, canonicalises and merges reports
│   │   ├── ConfigurationService.ts  # Typed access to all `fileCoverage.*` settings
│   │   ├── FrameworkDetectionService.ts
│   │   ├── StatusBarService.ts      # Status bar item and tooltip
│   │   ├── DecorationService.ts     # Gutter and overview-ruler decorations
│   │   ├── CoverageHoverProvider.ts # Per-line and file-level hover content
│   │   ├── EditorTitleService.ts    # Per-editor coverage badge
│   │   ├── QuickActionService.ts    # Quick pick menu
│   │   ├── PerformanceCacheService.ts
│   │   ├── RealTimeCoverageExecutor.ts # Opt-in per-file test execution
│   │   ├── FileCoverageExecutor.ts  # Legacy executor, kept for reference, not wired in
│   │   ├── ErrorHandlingService.ts  # Central error policy and notifications
│   │   ├── LoggingService.ts        # "File Coverage" output channel
│   │   ├── TelemetryService.ts      # Opt-in, local-only counters
│   │   └── WorkspaceTrustService.ts
│   ├── types/Coverage.ts            # Shared domain types
│   ├── ui/CoverageStatusBar.ts      # Standalone status bar widget (not used by the manager)
│   ├── utils/Logger.ts              # Static logger helper (not used by the manager)
│   └── test/                        # Jest suites, fixtures and the activation smoke test
├── docs/                            # Architecture and coverage-format reference
├── images/icon.png                  # 128x128 Marketplace icon
├── .vscode/                         # Debug configs and tasks
└── package.json                     # Extension manifest (VS Code's equivalent of a manifest file)
```

## How the pieces fit together

1. **Activation** — `extension.ts` creates `LoggingService`, `TelemetryService`, `WorkspaceTrustService` and `ErrorHandlingService`, then constructs `CoverageManager` and registers the six commands.
2. **Events** — `CoverageManager` listens for editor changes, document open, save and text changes (debounced), then asks `CoverageProvider` for the coverage of the active file.
3. **Discovery and parsing** — `CoverageProvider` resolves `fileCoverage.coverageFiles` per workspace folder (literal path first, then glob), dispatches to `CoverageParser` by file name and extension, canonicalises every report path to an absolute path and merges duplicates preferring entries that carry line data.
4. **Presentation** — the result is pushed into `StatusBarService`, `DecorationService`, `CoverageHoverProvider` and the cache. Nothing in the UI layer reads files itself.
5. **Optional execution** — when `fileCoverage.enableFileCoverage` is on, `RealTimeCoverageExecutor` builds a command from the detected framework, runs it with a timeout, reads the temporary report and feeds it back into the same presentation path.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full walkthrough, including the data model and the extension points.

## Adding a coverage format

The parser is intentionally the easiest place to extend.

1. Add a public `parseXxx(content: string): Map<string, FileCoverage>` method to `CoverageParser`. Every returned entry must fill all four metrics and set `lines.details` (use `[]` when the format has no per-line data).
2. Register the format in `CoverageProvider.parseCoverageFile`, which dispatches on extension and file name.
3. If the format uses a new default file name, add it to the `fileCoverage.coverageFiles` default in **both** `package.json` and `ConfigurationService.getCoverageFiles()`.
4. If the format writes unusual paths (`file://` URLs, project-relative paths), make sure `CoverageProvider.canonicalCoveragePath` handles them.
5. Add fixtures under `src/test/mocks/` and a suite in `src/test/CoverageParser.test.ts` covering the happy path, empty input, malformed input, and — when the format has per-line data — the produced `lines.details`.
6. Update the table in [docs/COVERAGE-FORMATS.md](docs/COVERAGE-FORMATS.md) and the README format table.

`src/test/mocks/` contains representative Istanbul, LCOV, V8 and Jest-summary samples; copy their shape when adding new ones.

## Coding guidelines

- **TypeScript strict mode is on.** Avoid `any`; existing `any` usages are confined to untyped report payloads.
- **Never throw from an event handler.** Wrap work in `errorHandlingService.safeExecute(...)` and log through `LoggingService` so failures land in the output channel instead of becoming unhandled rejections.
- **Prefer reading reports over running tests.** New features should keep the default path filesystem-only and fast.
- **Keep the UI layer dumb.** Services that render should receive data, not fetch it.
- **Respect workspace trust.** Anything that executes a process must go through `WorkspaceTrustService`.
- **Match the existing style:** 4-space indent, single quotes, semicolons, 100 columns. `npm run check:fix` enforces it.
- **Keep lint clean.** `npm run ci:quality` must pass; if a rule genuinely does not apply, suppress it inline with `// biome-ignore <rule>: <reason>` rather than disabling it globally.
- **Update `README.md`, `CHANGELOG.md` and `docs/`** when you change a setting, command or default — the Marketplace page is generated from the manifest plus README.

## Tests

```bash
npm test                                        # typecheck + lint + all suites
npm run test:ci                                 # single-process Jest
npx jest src/test/CoverageParser.test.ts        # one suite
npx jest -t "should parse LCOV"                 # one test by name
```

The suite is organised as:

| Suite                                     | Covers                                                                |
| ----------------------------------------- | --------------------------------------------------------------------- |
| `CoverageParser.test.ts`                  | Every format, including produced line detail and error handling       |
| `PathMapping.test.ts`                     | Path normalisation and matching rules                                 |
| `FrameworkDetectionService.test.ts`       | Detection signals, confidence scoring, caching                        |
| `PerformanceCacheService.test.ts`         | Caching, debouncing, eviction                                         |
| `ConfigurationManager.test.ts`            | Settings defaults and validation                                      |
| `ErrorHandling.test.ts`                   | Error policy, telemetry gating, workspace trust                       |
| `integration/CoverageIntegration.test.ts` | End-to-end parsing and caching                                        |
| `integration/ExtensionSmoke.test.ts`      | Real `activate()`, status bar, hover, decorations, multi-report merge |

Additional suites cover the individual services: `CoverageProvider.test.ts` (discovery, globs, path
canonicalisation, merge precedence), `CoverageHoverProvider.test.ts` (line hovers, file summary),
`StatusBarService.test.ts` (metric selection, thresholds, tooltip), `DecorationService.test.ts`
(range mapping, execution-count tiers, caps, icons) and `RealTimeCoverageExecutor.test.ts` (command
building per framework, `${file}` substitution, debounce, cancellation, test-result parsing).

`src/test/setup.ts` mocks `vscode` and stubs `fs.promises`; if a test needs real files, restore the real module the way `ExtensionSmoke.test.ts` does.

## Commits and pull requests

- Branch from `main` and keep each pull request focused on one concern.
- Write [Conventional Commits](https://www.conventionalcommits.org/) messages, for example `fix(parser): keep DA records from LCOV` or `feat(statusbar): show branch metric`.
- Update `CHANGELOG.md` under `## [Unreleased]`.
- Make sure `npm test` passes and describe how you verified the change: which report format, which framework, which editor behaviour.
- Screenshots or a short recording help a lot for UI changes.

Please report bugs with the VS Code version, extension version, framework and report format in use, the relevant lines from the **File Coverage** output channel (with `fileCoverage.logLevel` set to `debug`), and a minimal sample report when the parsing is wrong.

## Release process

1. Run `npm test` and make sure everything is green.
2. Update `CHANGELOG.md`, moving `Unreleased` items into the new version.
3. Bump the version with `npm version patch`, `npm version minor` or `npm version major` — the Marketplace rejects re-publishing an existing version.
4. Run `npm run package` and smoke-test the VSIX with `code --install-extension`.
5. Run `npm run publish` locally, or push a `v*` tag and let `.github/workflows/release.yml` publish it (requires the `VSCE_PAT` repository secret).

Publishing also refreshes the Marketplace page, so double-check the README, icon and `package.json` metadata before tagging.

### Branch and tag rules

CI runs **only on `main`**: pushes to any other branch, and pull requests, start no workflow.
Releases run only for a `v*` tag whose commit is an ancestor of `main`, which the release job
verifies before publishing. See [GITHUB-ACTIONS.md](GITHUB-ACTIONS.md) for the exact triggers and
for recipes to widen them (another branch, pull request checks, a different release branch).
