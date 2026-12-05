# Quick reference

One page for everything you reach for daily. Full details live in the README and the
`docs/` folder.

## Install and first run

```bash
code --install-extension RajatMalik.file-coverage-insight
```

Generate a report once, open a source file, read the status bar:

```bash
npx jest --coverage                       # Jest
npx vitest run --coverage                 # Vitest
ng test --code-coverage --watch=false     # Angular / Karma
npx c8 npm test                           # c8, nyc, Mocha, Jasmine
```

## What the status bar means

| Display           | Meaning                                                 |
| ----------------- | ------------------------------------------------------- |
| `✅ 82% (Jest)`   | 82% of the preferred metric, framework detected as Jest |
| `⚠️ 65% (Vitest)` | Below the `yellow` threshold (default 80)               |
| `❌ 42% (Karma)`  | Below the `red` threshold (default 50)                  |
| `❓ No Coverage`  | No report entry for this file                           |

Thresholds and the displayed metric are configurable; the tooltip always lists all four
metrics plus the detection confidence.

## Commands

| Action           | How                                                      |
| ---------------- | -------------------------------------------------------- |
| Refresh coverage | `Ctrl+Alt+C` / `Cmd+Alt+C`, or click the status bar item |
| Quick actions    | `Ctrl+Alt+Shift+C`                                       |
| Everything else  | `Ctrl+Shift+P` then type "File Coverage"                 |

The same refresh and quick-action buttons appear in the editor tab bar and the right-click
menu for `.ts`, `.tsx`, `.js` and `.jsx` files.

## Settings worth knowing

```json
{
    "fileCoverage.preferredMetric": "lines",
    "fileCoverage.thresholds": { "red": 50, "yellow": 80 },
    "fileCoverage.gutterDecorations": true,
    "fileCoverage.coverageFiles": ["coverage/coverage-final.json", "coverage/lcov.info"],
    "fileCoverage.runTestsCommand": "npx jest ${file} --coverage",
    "fileCoverage.logLevel": "debug"
}
```

| Setting              | Default                                 | Change it when                                        |
| -------------------- | --------------------------------------- | ----------------------------------------------------- |
| `preferredMetric`    | `lines`                                 | You care most about branch or function coverage       |
| `thresholds`         | red 50, yellow 80                       | Your team has different standards                     |
| `coverageFiles`      | coverage-final, summary, lcov, v8-final | Reports live elsewhere, or you use a monorepo         |
| `gutterDecorations`  | `false`                                 | You want uncovered lines highlighted while reading    |
| `enableFileCoverage` | `false`                                 | You want the extension to run tests for the open file |
| `runTestsCommand`    | empty                                   | Auto-detection cannot find or run your tests          |
| `excludePatterns`    | `.d.ts`, tests, `node_modules`          | You want extra files ignored                          |
| `logLevel`           | `info`                                  | You are debugging why coverage is missing             |

## Where reports come from

| Runner          | Default report paths                                                                   |
| --------------- | -------------------------------------------------------------------------------------- |
| Jest            | `coverage/coverage-final.json`, `coverage/lcov.info`, `coverage/coverage-summary.json` |
| Vitest          | `coverage/coverage-final.json` (Istanbul provider) or `coverage/lcov.info`             |
| Angular / Karma | `coverage/lcov.info` (add the `json` reporter for line detail)                         |
| c8              | `coverage/coverage-final.json`                                                         |
| nyc             | `coverage/coverage-final.json`, `coverage/lcov.info`                                   |

Only `coverage-final.json` and `lcov.info` carry per-line data, which is what hover detail
and gutter highlighting need.

## Quick fixes

| Symptom                        | Fix                                                                      |
| ------------------------------ | ------------------------------------------------------------------------ |
| Nothing appears                | Run tests with coverage, then check the **File Coverage** output channel |
| "No Coverage" for one file     | The report has no entry for it, or the file is excluded                  |
| Percentages but no line detail | Add the `json` (Istanbul) or `lcov` reporter                             |
| Stale numbers                  | `Ctrl+Alt+C`, or enable `refreshOnSave`                                  |
| Wrong file's data              | The report lacks absolute paths; prefer `coverage-final.json`            |
| Nothing in a monorepo package  | Add that package's report path or a glob to `coverageFiles`              |
| Editor feels slow              | Turn off `gutterDecorations`, keep `enableFileCoverage` off              |

## Development

When a file shows **No Coverage**, hover it or click the status bar item: the extension names the
command to run for your detected framework (for example `npx jest --coverage`), lists the report
paths it searched, and offers buttons to run tests, refresh, open settings or open the log.

```bash
npm ci                # install
npm run build:dev     # bundle with source maps (F5 uses this)
npm test              # typecheck + lint + Jest suites (183 tests)
npm run ci:quality    # Biome check + format check + typecheck
npm run test:coverage # Jest with coverage thresholds
npm run build:verify  # build dist/extension.js and load it to verify the API
npm run run:dist      # run the built extension in a VS Code window
npm run package       # -> file-coverage-insight-<version>.vsix
npm run package:list  # preview the 9 files that will ship
```

Press F5 in VS Code and choose _Run Extension_. See CONTRIBUTING.md for the full developer
guide and `docs/ARCHITECTURE.md` for how the pieces fit together.
