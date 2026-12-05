# Project structure

A file-by-file map of the repository, plus how the build and packaging pipeline turns the
sources into a Marketplace-ready VSIX. For the runtime flow, see the architecture document
in the `docs/` folder.

## Repository map

```
file-coverage-insight/
├── src/
│   ├── extension.ts                      # Entry point: activate(), command registration, deactivate()
│   ├── core/
│   │   └── CoverageManager.ts            # Orchestrates editor events -> providers -> UI
│   ├── parsers/
│   │   └── CoverageParser.ts             # Istanbul, Jest summary, LCOV, V8 and HTML parsers
│   ├── services/
│   │   ├── ConfigurationService.ts       # Typed getters for every fileCoverage.* setting
│   │   ├── CoverageProvider.ts           # Discovery, parse dispatch, path canonicalisation, merge
│   │   ├── CoverageHoverProvider.ts      # Per-line and file-level hover markdown
│   │   ├── DecorationService.ts          # Gutter / overview-ruler decorations and their icons
│   │   ├── EditorTitleService.ts         # Per-editor coverage badge
│   │   ├── FrameworkDetectionService.ts  # Framework/project detection with confidence
│   │   ├── PerformanceCacheService.ts    # 30 s cache, debounce helper, cache trimming
│   │   ├── QuickActionService.ts         # Quick pick actions and terminal test runs
│   │   ├── RealTimeCoverageExecutor.ts   # Opt-in per-file test execution
│   │   ├── FileCoverageExecutor.ts       # Superseded executor, kept for reference
│   │   ├── StatusBarService.ts           # Status bar item and tooltip
│   │   ├── ErrorHandlingService.ts       # Error classification, notifications, safe wrappers
│   │   ├── LoggingService.ts             # "File Coverage" output channel (singleton)
│   │   ├── TelemetryService.ts           # Opt-in local counters (singleton)
│   │   └── WorkspaceTrustService.ts      # Gates process execution (singleton)
│   ├── types/
│   │   └── Coverage.ts                   # CoverageReport, FileCoverage, LineDetail, enums
│   ├── ui/
│   │   └── CoverageStatusBar.ts          # Standalone status bar widget (not wired into the manager)
│   ├── utils/
│   │   └── Logger.ts                     # Static logger helper (not used by the manager)
│   └── test/
│       ├── setup.ts                      # Global vscode mock + fs.promises stubs
│       ├── CoverageParser.test.ts        # All formats, line detail, error paths
│       ├── PathMapping.test.ts           # Path normalisation and matching
│       ├── FrameworkDetectionService.test.ts
│       ├── PerformanceCacheService.test.ts
│       ├── ConfigurationManager.test.ts
│       ├── ErrorHandling.test.ts
│       ├── integration/CoverageIntegration.test.ts   # Parsing + caching end to end
│       ├── integration/ExtensionSmoke.test.ts        # Real activate(), status bar, hover, gutter, merge
│       └── mocks/                        # istanbul-coverage.json, lcov.info, v8-final.json, coverage-summary.json
├── docs/
│   ├── ARCHITECTURE.md                   # Runtime flow, services, error policy, performance
│   └── COVERAGE-FORMATS.md               # Per-format parsing reference + how to add one
├── images/
│   ├── icon.png                          # 128x128 PNG referenced by "icon" in package.json
│   ├── icon.jpeg                         # Original artwork, source for the PNG
│   └── create-icon.md / README.md        # Icon notes (not published)
├── assets/
│   ├── icon.png                          # Legacy copy of the icon
│   └── images/                           # Placeholder screenshots, not referenced by the README
├── .github/workflows/
│   ├── ci.yml                            # Lint, format, typecheck, tests (3 Node versions), coverage, cross-OS, build, package, audit
│   ├── release.yml                       # Tag -> verify -> vsix -> GitHub release -> Marketplace publish
│   └── codeql.yml                        # Weekly + per-PR CodeQL security analysis
├── scripts/
│   └── verify-build.js                   # Loads dist/extension.js with a stubbed vscode module
├── .vscode/
│   ├── launch.json                       # "Run Extension" (build:dev + F5). Do not use "Extension Tests".
│   ├── tasks.json                        # npm tasks, including build:dev
│   └── extensions.json                   # Recommended extensions for contributors
├── package.json                          # Manifest: metadata, commands, menus, keybindings, settings, scripts
├── package.nls.json                      # English strings for %command.*% / %config.*% placeholders
├── package.nls.es.json                   # Spanish strings
├── .vscodeignore                         # Publish whitelist - see "Packaging" below
├── tsconfig.json                         # Strict TypeScript config (out/ is legacy output)
├── jest.config.js                        # ts-jest, roots: src, coverage thresholds (aspirational)
├── biome.json                            # Linting + formatting for TS/JS/JSON (Biome)
├── .prettierrc                           # Markdown formatting only
├── .editorconfig / .gitattributes        # Editor defaults and LF line endings
├── README.md                             # Marketplace landing page
├── CHANGELOG.md                          # Keep a Changelog history
├── CONTRIBUTING.md                       # Setup, scripts, guidelines, release process
├── LICENSE                               # MIT + third-party attributions + privacy notice
├── QUICK_REFERENCE.md                    # One-page cheat sheet
├── MARKETPLACE_CHECKLIST.md              # Publish runbook
└── PROJECT_STRUCTURE.md                  # This file
```

esbuild has no config file: its flags live in the npm scripts in `package.json`.

## Leftover files

`src/ui/CoverageStatusBar.ts`, `src/utils/Logger.ts` and
`src/services/FileCoverageExecutor.ts` compile but are not used by the active code path.
They are kept because they document earlier iterations; remove them in a dedicated cleanup
change if you want a smaller codebase.

## Build pipeline

| Command             | Tool                    | Output                       | Used by                                |
| ------------------- | ----------------------- | ---------------------------- | -------------------------------------- |
| `npm run build`     | esbuild, minified       | `dist/extension.js`          | `vsce package` and `vscode:prepublish` |
| `npm run build:dev` | esbuild with source map | `dist/extension.js` + `.map` | the F5 debug configuration             |
| `npm run watch`     | esbuild `--watch`       | `dist/extension.js`          | manual development loop                |
| `npm run typecheck` | `tsc --noEmit`          | -                            | `pretest` and CI                       |
| `npm run compile`   | `tsc`                   | `out/**` (legacy)            | not part of the shipped package        |

Two more scripts wrap the pipeline for convenience: `npm run build:verify` builds and then
runs `scripts/verify-build.js` (which loads `dist/extension.js` with a stubbed `vscode`
module and asserts the extension API is exported), and `npm run run:dist` builds a dev
bundle and opens a VS Code window with `--extensionDevelopmentPath`.

`main` in `package.json` points at `./dist/extension.js`, so anything that must be visible
when you press F5 has to come from the esbuild bundle, never from `out/`.

## Packaging

`vsce` reads three sources of truth:

1. **`package.json`** - the extension manifest. It is the VS Code equivalent of a browser
   extension's `manifest.json`: identity (`name`, `publisher`, `version`, `icon`),
   compatibility (`engines.vscode`, `capabilities`, `extensionKind`), discoverability
   (`displayName`, `description`, `keywords`, `categories`) and every contribution
   (`commands`, `menus`, `keybindings`, `configuration`).
2. **`.vscodeignore`** - the publish whitelist. The first line excludes everything and the
   negations re-include only what the extension needs at runtime, so a published package
   contains exactly nine files: `package.json`, `package.nls.json`, `package.nls.es.json`,
   `dist/extension.js`, `README.md`, `CHANGELOG.md`, `LICENSE`, `images/icon.png` and the
   `.vscodeignore` itself.
3. **`README.md` / `CHANGELOG.md` / `LICENSE`** - rendered on the Marketplace page.

Always verify the file list before publishing:

```bash
npx vsce ls          # prints exactly what will ship
npx vsce package     # produces file-coverage-insight-<version>.vsix
```

### Marketplace requirements checklist

| Requirement                                         | Where it is satisfied                                                       |
| --------------------------------------------------- | --------------------------------------------------------------------------- |
| Unique `publisher` + `name`                         | `RajatMalik.file-coverage-insight`                                          |
| Semver `version` that has not been published before | `package.json`                                                              |
| `engines.vscode`                                    | `^1.74.0`                                                                   |
| 128x128 PNG icon                                    | `images/icon.png`, referenced by the `icon` field                           |
| README, LICENSE, CHANGELOG                          | repository root, re-included by `.vscodeignore`                             |
| `repository`, `homepage` and `bugs` URLs            | `package.json`                                                              |
| Descriptive `description` and rich `keywords`       | `package.json`                                                              |
| Untrusted and virtual workspace policy              | the `capabilities` field                                                    |
| Working `activationEvents`                          | `onLanguage:typescript`, `javascript`, `typescriptreact`, `javascriptreact` |

## CI/CD

| Workflow      | Trigger                              | Stages                                                                                                                                                                                                                                                                         |
| ------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ci.yml`      | push to `main` only                  | `lint` (Biome), `format` (Biome + Prettier), `typecheck`, `unit-tests` (Node 18/20/22), `coverage` (enforces the thresholds), `cross-platform` (Windows/macOS), `build` (with `build:verify`), `package` (`vsce ls` then `vsce package`), `audit`, and a `ci-success` gate job |
| `release.yml` | tag matching `v*` that is on `main`  | verify, package, then `vsce publish` using the `VSCE_PAT` secret                                                                                                                                                                                                               |
| `codeql.yml`  | push to `main` and a weekly schedule | CodeQL `security-and-quality` analysis of the TypeScript sources                                                                                                                                                                                                               |

**Only `main` can start a workflow.** Feature branches, forks and other long-lived branches run
nothing; pull request checks and manual dispatch are switched off on purpose. Tags are verified
inside the release job, because a tag can point at a commit from any branch. The full rules, and
how to widen or narrow them later, are documented in
[GITHUB-ACTIONS.md](GITHUB-ACTIONS.md).

**No artifacts are stored.** No workflow calls `actions/upload-artifact`, and the release
workflow publishes straight to the Marketplace without attaching a `.vsix` to the GitHub
release, so nothing is written to GitHub's artifact or release storage. Every job works in
its own runner workspace and discards it afterwards. The only cache in use is the
`setup-node` dependency cache, which is a build-speed feature rather than an artifact.

Repository secret required for publishing: `VSCE_PAT`, an Azure DevOps personal access
token with the _Marketplace: Manage_ scope for the `RajatMalik` publisher.
