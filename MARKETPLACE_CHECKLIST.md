# Marketplace publishing runbook

Everything that must be true before `vsce publish` runs, plus the commands to verify it.
Items marked **[action]** still need a human decision or asset.

## 1. Identity and manifest

- [x] `publisher` is `RajatMalik` and matches the Marketplace publisher that owns `VSCE_PAT`
- [x] `name` is `file-coverage-insight` (stable — the extension ID `RajatMalik.file-coverage-insight` must not change, existing installs depend on it)
- [x] `displayName` is "File Coverage Insight"
- [x] `description` is one search-friendly sentence under 200 characters
- [x] `version` follows semver and is **not** already published on the Marketplace
- [x] `engines.vscode` is declared (`^1.74.0`)
- [x] `categories` are `Testing` and `Other`
- [x] 38 keywords covering tool names, metrics and frameworks
- [x] `repository`, `homepage` and `bugs` point at `github.com/malikrajat/file-coverage-insight`
- [x] `license` is `MIT` with a full `LICENSE` file
- [x] `author`, `icon`, `galleryBanner`, `qna`, `sponsor` and `badges` are filled in
- [x] `capabilities.untrustedWorkspaces` and `capabilities.virtualWorkspaces` declare the real policy
- [x] `extensionKind: ["workspace"]` so the extension runs beside the files in remote setups
- [ ] **[action]** confirm the `sponsor.url` and author email are still current

## 2. Assets

- [x] Icon is a 128x128 **PNG** at `images/icon.png`, referenced by the `icon` field
      (a JPEG would be rejected by the Marketplace)
- [x] `assets/images/screenshot*.png` are ignored by `.vscodeignore` because the current
      files are unusable placeholders
- [ ] **[action]** capture real screenshots (1920x1080 or larger, dark theme) showing the
      status bar, the line hover and the gutter highlighting, add them to `assets/images/`,
      reference them from the README and re-include the folder in `.vscodeignore`

## 3. Documentation

- [x] `README.md` — value proposition, format support table, install, quick start,
      commands, all 15 settings, framework setup, troubleshooting, FAQ, privacy, roadmap
- [x] `CHANGELOG.md` — Keep a Changelog format with every shipped version
- [x] `CONTRIBUTING.md` — setup, script reference, architecture tour, test map, PR and
      release process
- [x] `PROJECT_STRUCTURE.md` — file-by-file map plus the packaging pipeline
- [x] `docs/ARCHITECTURE.md` — runtime flow, services, error policy, performance
- [x] `docs/COVERAGE-FORMATS.md` — parsing rules per format and how to add one
- [x] `QUICK_REFERENCE.md` — one-page cheat sheet
- [x] `LICENSE` — MIT, third-party attributions, accurate privacy notice

## 4. Package contents

- [x] `.vscodeignore` is a whitelist: `npx vsce ls` must print exactly these files

```
README.md
package.nls.json
package.nls.es.json
package.json
LICENSE
CHANGELOG.md
.vscodeignore
dist/extension.js
images/icon.png
```

Re-verify after changing anything in the build pipeline:

```bash
npm run build
npx vsce ls
```

## 5. Quality gate

- [x] `npm run typecheck` passes (TypeScript strict)
- [x] `npm run lint` passes with no errors
- [x] `npm test` passes — 139 tests across 8 suites
- [x] `src/test/integration/ExtensionSmoke.test.ts` exercises the real `activate()`:
      status bar text, per-line hover, gutter decorations, and report merging
- [x] `npm run build` produces a valid `dist/extension.js`
- [x] A packaged VSIX installs and runs (`code --install-extension <file>.vsix`)
- [x] CI workflows reference only maintained actions (checkout v4, setup-node v4,
      upload-artifact v4, softprops/action-gh-release v2) and no missing dev dependencies

## 6. Publish

```bash
npm test                       # final gate
npm version patch              # or edit package.json; Marketplace rejects duplicates
npm run package                # file-coverage-insight-<version>.vsix
npx vsce publish               # requires VSCE_PAT with Marketplace: Manage scope
```

Or push a tag and let CI do it:

```bash
git tag v1.0.2 && git push origin v1.0.2
```

The `release.yml` workflow verifies the build, attaches the VSIX to the GitHub release and
publishes to the Marketplace using the `VSCE_PAT` repository secret.

After publishing, confirm on the Marketplace page:

- [ ] the icon renders
- [ ] the README is formatted correctly and internal links resolve
- [ ] the version, install count and categories are correct
- [ ] the extension appears for searches such as "coverage", "jest coverage",
      "uncovered lines" and "branch coverage"

## 7. Ranking notes

Marketplace ordering is driven mainly by install count, ratings, recency and whether the
query matches the display name, description, keywords or README text. The controllable
parts are already optimised here (name, one-line description, 38 keywords, keyword-rich
README headings, categories). Reaching the top of a broad query such as "coverage"
additionally requires installs and reviews, so:

- publish early so installs can accumulate;
- ask users to rate the extension in the README and in the release notes;
- keep the CHANGELOG fresh — recency is a ranking signal;
- consider a focused display name only if the generic one underperforms, remembering that
  changing the ID would break existing installations.
