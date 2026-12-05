# Coverage formats

This reference describes exactly how each report format is parsed, what the extension can
and cannot derive from it, and how to add a new one.

## Dispatch

`CoverageProvider.parseCoverageFile` chooses a parser from the file name and extension:

| Match                                 | Parser                         | Entry in `fileCoverage.coverageFiles` |
| ------------------------------------- | ------------------------------ | ------------------------------------- |
| `.json` containing `coverage-summary` | `parseCoverageSummaryJson`     | `coverage/coverage-summary.json`      |
| `.json` containing `v8-final`         | `parseV8Coverage`              | `coverage/v8-final.json`              |
| any other `.json`                     | `parseJsonCoverage` (Istanbul) | `coverage/coverage-final.json`        |
| `.info`                               | `parseLcovCoverage`            | `coverage/lcov.info`                  |
| `.html`                               | `parseHtmlCoverage`            | not enabled by default                |

Istanbul `coverage-final.json` is listed first in the defaults because it is the only
widely produced report with complete line, statement, function _and_ branch data.

## Istanbul JSON (`coverage-final.json`)

Produced by Jest's `json` reporter, nyc and c8. Keyed by file path, each entry looks like:

```json
{
  "/abs/path/src/a.ts": {
    "statementMap": { "0": { "start": { "line": 1, "column": 0 }, "end": { … } } },
    "fnMap":        { "0": { "name": "greet", "decl": { "start": { "line": 3 } } } },
    "branchMap":    { "0": { "type": "if", "locations": [ { … }, { … } ] } },
    "s": { "0": 3 }, "f": { "0": 1 }, "b": { "0": [1, 0] }
  }
}
```

Mapping to the data model:

| Metric          | Rule                                                                                                                                |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| statements      | `total = keys(s)`, `covered = count(count > 0)`                                                                                     |
| functions       | `total = keys(f)`, `covered = count(count > 0)`                                                                                     |
| branches        | `total = Σ length(b[id])`, `covered = Σ count(entry > 0)` — one entry per branch path, not per branch                               |
| lines           | derived from `statementMap`: each statement contributes its `start.line`; when a line has several statements the highest count wins |
| `lines.details` | one `LineDetail` per distinct line, sorted by line number                                                                           |

This is the format to prefer when you need gutter highlighting. In LCOV terms it is the
equivalent of LCOV _plus_ branch identifiers and statement maps.

## Jest `coverage-summary.json`

```json
{ "total": { … }, "/abs/path/src/a.ts": {
    "lines": { "total": 230, "covered": 190, "pct": 82.6 }, "functions": { … },
    "statements": { … }, "branches": { … } } }
```

Only aggregate counters are present, so:

- percentages, thresholds, colours and the hover summary table all work;
- `lines.details` is empty, therefore line-level hover text and gutter decorations are
  unavailable for this file;
- `pct` is recomputed from `covered/total` so rounding stays consistent with the other
  formats.

The `total` pseudo-entry is skipped. Angular CLI's `json-summary` reporter produces the
same shape.

## LCOV (`lcov.info`)

Records are accumulated until `end_of_record`; the parser understands:

| Tag                             | Meaning               | Used for                                   |
| ------------------------------- | --------------------- | ------------------------------------------ |
| `SF:`                           | source file           | report key (canonicalised later)           |
| `DA:<line>,<hits>[,<checksum>]` | executed line record  | `lines.details`                            |
| `LF:` / `LH:`                   | lines found / hit     | line totals, fallback when `DA:` is absent |
| `FNF:` / `FNH:`                 | functions found / hit | function totals                            |
| `BRF:` / `BRH:`                 | branches found / hit  | branch totals                              |

Notes:

- `FN:` and `BRDA:` records are not parsed; the aggregate counters are trusted instead.
- When `LF`/`LH` are missing, totals are derived from the `DA:` records.
- `statements` mirrors `lines`, because LCOV has no statement metric.
- LCOV is the most portable format: Jest, Angular/Karma, Vitest, c8 and nyc can all emit
  it, which makes it the safest single format to configure.

## V8 (`v8-final.json`)

The raw V8 format from Node's built-in coverage is range-based and is only partially
usable without the original source text:

- **functions** are exact: a function counts as covered when any of its ranges has
  `count > 0`;
- **lines and statements** are currently estimated from function coverage;
- **branches** are not available at all.

Keys are `file://` URLs; `canonicalCoveragePath` converts them so they match absolute
editor paths.

If you can choose, prefer c8 with its default Istanbul reporter, which produces a
`coverage-final.json` and therefore full fidelity, over the raw V8 report.

## HTML reports

`parseHtmlCoverage` is a best-effort fallback:

1. if the page embeds `window.__coverage__ = { … }`, that JSON is parsed with the Istanbul
   parser;
2. otherwise `<tr>` rows are scanned and the first four cells are read as file name and
   line/function/branch percentages.

Table scraping yields percentages only and is fragile across report themes; never rely on
it when a JSON or LCOV report is available.

## Path canonicalisation and merging

Before anything is stored, every report key passes through `canonicalCoveragePath`:

| Input                             | Stored as                         |
| --------------------------------- | --------------------------------- |
| `src/core/App.ts` (relative)      | `<workspaceRoot>/src/core/App.ts` |
| `D:\repo\src\core\App.ts`         | `D:/repo/src/core/App.ts`         |
| `file:///d:/repo/src/core/App.ts` | `D:/repo/src/core/App.ts`         |
| `file:///workspace/src/a.ts`      | `/workspace/src/a.ts`             |

Duplicates are merged by `mergeCoverageEntry`, which keeps the entry with line detail when
one of the two has none. Consequences worth remembering:

- the order of `fileCoverage.coverageFiles` does not affect which entry survives;
- a relative LCOV key and an absolute Jest key for the same file become one entry;
- a format that provides no line detail for a file cannot overwrite another format's
  detailed entry for that same file.

A workspace folder that does not exist, or a report listed in the configuration but never
generated, is skipped silently apart from a log line.

## Adding a format — checklist

1. Implement `parseXxx(content, filePath?)` in `src/parsers/CoverageParser.ts`.
2. Always return all four metrics. Return `details: []` rather than omitting the field.
3. Compute percentages as `Math.round(covered / total * 100)` and guard against a zero
   total, so thresholds and tooltips stay consistent.
4. Route recoverable problems through `loggingService` and return an empty map; throw only
   for genuinely invalid input (the existing summary and V8 parsers throw on bad JSON and
   are wrapped by `ErrorHandlingService`).
5. Register the format in `CoverageProvider.parseCoverageFile` and, if it should be read
   by default, extend the defaults in `package.json`, `package.nls.json` and
   `ConfigurationService.getCoverageFiles()`.
6. Add a fixture in `src/test/mocks/`, tests in `src/test/CoverageParser.test.ts`, and — if
   the format introduces new path shapes — a case in
   `src/test/integration/ExtensionSmoke.test.ts`.
7. Update the format tables in this file and in `README.md`.

## Quick reference: which report should a project use?

| Goal                                         | Best report                                        |
| -------------------------------------------- | -------------------------------------------------- |
| Full detail, one file                        | Istanbul `coverage-final.json`                     |
| Widest tool compatibility                    | LCOV `lcov.info`                                   |
| Fastest summary only                         | Jest `coverage-summary.json`                       |
| Node built-in coverage without extra tooling | c8 → `coverage-final.json` (preferred over raw V8) |
