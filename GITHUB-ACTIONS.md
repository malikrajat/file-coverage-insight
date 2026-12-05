# GitHub Actions: branch and tag rules

This repository is configured so that **only `main` can start a workflow**, and **releases can
only be cut from a tag that points at a commit on `main`**. This file documents the current
rules, exactly where they live, and how to change them later.

## Current rules at a glance

| Workflow | File                            | Runs when                                                                        | Can it run from another branch?                           |
| -------- | ------------------------------- | -------------------------------------------------------------------------------- | --------------------------------------------------------- |
| CI       | `.github/workflows/ci.yml`      | A commit is pushed to `main`                                                     | No                                                        |
| CodeQL   | `.github/workflows/codeql.yml`  | A commit is pushed to `main`, plus a weekly scheduled scan of the default branch | No                                                        |
| Release  | `.github/workflows/release.yml` | A tag matching `v*` is pushed **and** the tagged commit is on `main`             | No - a tag from another branch is rejected inside the job |

Consequences worth knowing:

- Pushing to a feature branch, a fork, or any other long-lived branch such as `develop` starts
  **no** workflow. Work stays local until it lands on `main`.
- Pull request checks are **off**. There is no CI gate before a merge; `main` is validated right
  after the merge instead. To bring pre-merge validation back, see
  [Enable pull request checks](#4-enable-pull-request-checks).
- Manual runs (`workflow_dispatch`) are **off** everywhere. That is deliberate: the manual
  dispatch button lets you pick _any_ branch or ref, which would break the "main only" rule.
  There is a safe way to re-enable it [below](#5-re-enable-manual-runs-safely).
- Because nothing runs for other tags, a tag pushed from a stray branch fails loudly instead of
  silently publishing to the Marketplace.

## Where each rule is defined

### 1. CI runs on `main` only

`.github/workflows/ci.yml`, at the top of the file:

```yaml
on:
    push:
        branches: [main]
```

That `branches` list is the filter. There is no `pull_request`, no `workflow_dispatch` and no tag
pattern, so nothing else can start this workflow.

### 2. CodeQL runs on `main` only

`.github/workflows/codeql.yml`:

```yaml
on:
    push:
        branches: [main]
    schedule:
        - cron: '30 4 * * 1' # every Monday at 04:30 UTC
```

Scheduled workflows always run against the repository's **default branch**. As long as your
default branch is `main` (Settings → Branches), the weekly scan follows the same rule.

### 3. Releases only from tags on `main`

`.github/workflows/release.yml` is triggered by a tag:

```yaml
on:
    push:
        tags:
            - 'v*'
```

Trigger filters cannot tell _which branch_ a tag came from: a tag is a pointer to a commit, and
that commit can belong to any branch. The workflow therefore proves it at runtime, as the second
step of the job:

```yaml
- name: Verify the tag was created from main
  run: |
      git fetch --no-tags origin main
      if git merge-base --is-ancestor "$GITHUB_SHA" origin/main; then
        echo "Tag ${GITHUB_REF_NAME} points at ${GITHUB_SHA}, which is on main. Proceeding."
      else
        echo "::error::Tag ${GITHUB_REF_NAME} points at a commit that is not on main. Refusing to release."
        exit 1
      fi
```

Two details make this reliable:

- `actions/checkout` uses `fetch-depth: 0` because `git merge-base` needs history, not the
  default single-commit shallow clone.
- `git merge-base --is-ancestor` asks "is this commit part of `main`'s history?", which is exactly
  the question that matters. It accepts a tag on the tip of `main` and a tag on an older commit
  that is still an ancestor, while rejecting anything that only exists on another branch.

## How to change the rules

Every change below is a YAML edit in `.github/workflows/`, followed by a commit to `main`. Nothing
else in the repository needs to change.

### 1. Add another branch to CI

To also validate `develop`, for example:

```yaml
on:
    push:
        branches: [main, develop]
```

Add as many names as you like. Wildcards work too: `branches: ['release/**']` matches every branch
starting with `release/`. Make the same edit in `.github/workflows/codeql.yml` if you want the
security scan there as well.

### 2. Run CI on every branch

Remove the filter entirely:

```yaml
on:
    push:
```

This is the quickest change to make and the most expensive to run: every push to every branch
starts the full job matrix. Prefer naming the branches you actually care about.

### 3. Skip CI for documentation-only changes

Keeps the main-only rule while avoiding minutes burned on README edits:

```yaml
on:
    push:
        branches: [main]
        paths-ignore:
            - '**.md'
            - 'LICENSE'
            - 'docs/**'
```

`paths` does the opposite: with `paths: ['src/**', 'package.json']`, CI runs only when those files
change.

### 4. Enable pull request checks

Pull requests run workflows on the **head branch** of the PR, so this is the one change that
intentionally reintroduces non-`main` runs. Add:

```yaml
on:
    push:
        branches: [main]
    pull_request:
        branches: [main]
```

`pull_request.branches` filters by the **target** branch, so this only reacts to PRs that are about
to merge into `main`; a feature branch with no PR stays quiet.

### 5. Re-enable manual runs safely

`workflow_dispatch` lets whoever clicks _Run workflow_ choose any branch or tag. If you want the
button without the risk, add the trigger **and** a guard on the jobs:

```yaml
on:
    push:
        branches: [main]
    workflow_dispatch:

jobs:
    lint:
        if: github.ref == 'refs/heads/main'
```

The `if:` line makes a manual run started on any other ref a no-op.

### 6. Change which tags trigger a release

The pattern lives in `release.yml`:

```yaml
on:
    push:
        tags:
            - 'v*' # v1.0.0, v2.3.1-rc.1, ...
            - 'release-*' # example: an additional pattern
```

Useful variants: `'v[0-9]+.*'` for semver-like tags only, or `'v*.*.*'` to exclude tags such as
`v1` or `vNext`.

### 7. Release from a different branch

Say releases should come from a `release` branch instead of `main`. In `release.yml`, change the
branch in **both** places inside the verification step so the check and the fetch agree:

```yaml
- name: Verify the tag was created from release
  run: |
      git fetch --no-tags origin release
      if git merge-base --is-ancestor "$GITHUB_SHA" origin/release; then
        echo "Tag ${GITHUB_REF_NAME} is on release. Proceeding."
      else
        echo "::error::Tag ${GITHUB_REF_NAME} is not on release. Refusing to release."
        exit 1
      fi
```

To accept **either** branch, keep two checks:

```yaml
if git merge-base --is-ancestor "$GITHUB_SHA" origin/main ||
git merge-base --is-ancestor "$GITHUB_SHA" origin/release; then
```

### 8. Remove the guard entirely

Delete the _Verify the tag was created from main_ step and the `with: fetch-depth: 0` block. The
workflow will then publish from any tagged commit. Only do this if you accept that a tag from any
branch can reach the Marketplace.

### 9. Rename the default branch

If `main` is ever renamed (to `trunk`, for example), replace the name in four places:

1. `ci.yml` → `on.push.branches`
2. `codeql.yml` → `on.push.branches`
3. `release.yml` → `git fetch --no-tags origin main`, and the `origin/main` reference in the same step
4. Repository settings → General → Default branch

To find them all:

```bash
grep -rn "main" .github/workflows/
```

## How to verify a change

The workflows are plain YAML, so check them locally before pushing:

```bash
# Parse every workflow file (catches indentation and syntax mistakes)
python -c "import yaml,glob;[yaml.safe_load(open(f,encoding='utf-8')) for f in glob.glob('.github/workflows/*.yml')];print('ok')"

# Show which branches and tags would trigger each workflow
grep -n -A6 '^on:' .github/workflows/*.yml

# Rehearse the "tag must be on main" check without pushing a tag
git fetch --no-tags origin main
git merge-base --is-ancestor "$(git rev-parse HEAD)" origin/main && echo "on main" || echo "not on main"
```

After pushing, the **Actions** tab shows the run. A workflow that never appears means the trigger
did not match: check `on:` first, then confirm the push actually targeted `main`.

## Troubleshooting

| Symptom                                                                        | Cause                                                            | Fix                                                                                                                                                                     |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No workflow runs after a push                                                  | The branch is not `main` and is not listed in `on.push.branches` | Add the branch, or merge to `main`                                                                                                                                      |
| Release fails with _"points at a commit that is not on main"_                  | The tag was created from a branch commit                         | Merge or cherry-pick the commit onto `main`, then re-create the tag: `git push --delete origin v1.2.3 && git tag -d v1.2.3 && git tag v1.2.3 && git push origin v1.2.3` |
| Release fails at `git merge-base` with _"Not a valid object name origin/main"_ | The checkout was shallow                                         | Keep `fetch-depth: 0` on `actions/checkout`                                                                                                                             |
| Workflow runs but every job is skipped                                         | A job-level `if:` guard rejected the ref                         | Compare `github.ref` with the guard                                                                                                                                     |
| Actions minutes are still being consumed                                       | Another workflow, fork or PR is still triggering runs            | Review all three files in `.github/workflows/` and Settings → Actions                                                                                                   |

## Quick reference

| I want to...                     | Change this                                                                | In                          |
| -------------------------------- | -------------------------------------------------------------------------- | --------------------------- |
| Validate another branch          | `on.push.branches`                                                         | `ci.yml` (and `codeql.yml`) |
| Validate every branch            | Delete the `branches` filter                                               | `ci.yml`                    |
| Check pull requests before merge | Add `pull_request: branches: [main]`                                       | `ci.yml`                    |
| Skip docs-only pushes            | Add `paths-ignore` under `push`                                            | `ci.yml`                    |
| Get the manual run button back   | Add `workflow_dispatch` plus `if: github.ref == 'refs/heads/main'` on jobs | `ci.yml`                    |
| Change which tags release        | `on.push.tags`                                                             | `release.yml`               |
| Release from another branch      | The two branch names in the verification step                              | `release.yml`               |
| Drop the main-only guard         | Delete the verification step and `fetch-depth: 0`                          | `release.yml`               |
| Rename the default branch        | Four `main` references plus repository settings                            | all three files             |

## Related documentation

- [PROJECT_STRUCTURE.md](PROJECT_STRUCTURE.md) - CI/CD jobs and the packaging pipeline
- [CONTRIBUTING.md](CONTRIBUTING.md) - local scripts, tests and the release process
- [MARKETPLACE_CHECKLIST.md](MARKETPLACE_CHECKLIST.md) - what to verify before publishing
