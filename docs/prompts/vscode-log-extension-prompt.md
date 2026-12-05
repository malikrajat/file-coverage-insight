# Prompt: build a standalone VS Code log companion extension

Use this document as a complete build brief for another coding agent. Replace the
placeholder names (`Log Lens`, `your-publisher`, `support@example.com`) before sending it.

---

## Short copy-paste prompt

> Build a production-quality VS Code extension called **Log Lens** that captures, stores,
> displays, screenshots, emails, and exports error/failure logs. It must work as a
> standalone extension and be reusable by other extensions.
>
> Required features:
>
> - Capture only `error` and `failure` events by default; make the capture level configurable.
> - Persist logs across restarts with a configurable maximum and retention window.
> - Add a **Show Logs** webview panel with search, level filters, source filters, time range,
>   expandable stack/details, copy, refresh, clear, email, export, and screenshot actions.
> - Add a status bar item showing the current error count; clicking it opens the panel.
> - Add editor-title buttons for **Email Logs** and **Show Logs**.
> - Add commands: `Show Logs`, `Email Logs`, `Export Logs`, `Clear Logs`, `Capture Logs
Screenshot`, `Generate Diagnostics Bundle`, `Open Log Settings`.
> - **Email Logs** must open the user's default mail client with a pre-filled report
>   addressed to a configurable support email. Do not send anything server-side.
> - **Export Logs** must use `showSaveDialog` and write a complete `.log` report.
> - **Capture Logs Screenshot** must render the log panel (or a selected log entry) to PNG
>   and save it locally, using an in-webview DOM-to-image approach or a headless-browser
>   helper, without uploading anything.
> - Provide a public API so other extensions can register a log source:
>   `exports.registerLogSource(name, callback)` and `exports.addLog(entry)`.
> - Redact common secrets (tokens, API keys, passwords, bearer headers) before persisting,
>   emailing, or exporting.
> - Respect workspace trust and never run commands in an untrusted workspace.
> - Include unit tests, integration tests, lint, typecheck, build, and packaging scripts.
> - Update `README.md`, `CHANGELOG.md`, and add documentation screenshots for installation,
>   log panel, email, export, screenshot capture, and quick actions.
>
> Build it with TypeScript, esbuild, strict types, a clean service architecture, and no
> network code except the `mailto:` handoff. Start at version `1.0.0`, package a VSIX, and
> make every user-facing action available from the Command Palette.

---

## Full build brief

### 1. Mission

Build a **standalone VS Code extension** that gives developers a focused place to collect
and act on logs:

- capture errors and failures without drowning in info/debug noise
- view them in a fast, filterable panel
- copy a single entry or the whole report
- email the report to the maintainer
- export the report to a file
- generate a screenshot of the log UI
- generate a diagnostics bundle for bug reports
- let other extensions feed logs into the same panel through a public API

The extension must be useful on its own and reusable as a shared log companion.

Suggested name: **Log Lens**  
Suggested extension ID: `your-publisher.log-lens`  
Suggested package name: `log-lens`

### 2. Non-goals

Do not build:

- a cloud logging service
- an account system
- a backend that receives logs automatically
- a replacement for the VS Code Output panel
- terminal-output scraping through unofficial APIs
- any telemetry that leaves the machine without an explicit user action

### 3. User stories

1. As a developer, I want only errors and failures recorded so I can scan the important
   events quickly.
2. As a developer, I want to open a panel and see every captured event with timestamps,
   source, message, and stack/details.
3. As a developer, I want to filter by severity, source, text, and time.
4. As a developer, I want to email the log report to the maintainer with one click.
5. As a developer, I want to save a `.log` report and attach it to a GitHub issue.
6. As a developer, I want to capture a screenshot of the log panel so I can paste it into a
   bug report or documentation.
7. As a developer, I want to clear the captured logs and the output channel.
8. As an extension author, I want to push log entries from my own extension into Log Lens.
9. As a developer, I want logs to survive a VS Code restart.
10. As a privacy-conscious user, I want to know that nothing leaves my machine unless I
    explicitly email or export.

### 4. Required feature set

#### 4.1 Capture

- Capture levels: `error`, `warn`, `info`, `debug`.
- Default captured level: `error`.
- Treat "failure" as a first-class level for failed test runs, failed commands, failed
  parse operations, failed network calls, and similar recoverable failures.
- Provide an `errorOnly` mode that records only errors and failures.
- Provide a public capture API:

```ts
export interface LogLensEntry {
    timestamp?: string;
    level: 'error' | 'failure' | 'warn' | 'info' | 'debug';
    source: string;
    message: string;
    details?: string;
    stack?: string;
    metadata?: Record<string, unknown>;
}

export interface LogLensApi {
    addLog(entry: LogLensEntry): void;
    registerLogSource(name: string, provider: () => Promise<LogLensEntry[]>): Disposable;
    showLogs(): Promise<void>;
    emailLogs(): Promise<void>;
    exportLogs(): Promise<void>;
    clearLogs(): Promise<void>;
}
```

- Another extension should be able to do:

```ts
const api = vscode.extensions.getExtension('your-publisher.log-lens')?.exports as LogLensApi;
api?.addLog({ level: 'failure', source: 'my-extension', message: 'Coverage failed' });
```

#### 4.2 Storage

- Persist logs in `context.globalState` or extension storage as JSON.
- Keep a configurable maximum number of entries (default 200).
- Keep a configurable retention window (default 7 days).
- De-duplicate identical consecutive entries.
- Preserve the newest entries when trimming.
- Never persist raw secrets; run redaction before storage.

#### 4.3 Log panel

Create a webview panel opened by **Show Logs**:

- Header: title, subtitle, entry count, latest timestamp.
- Actions:
    - **Email Logs**
    - **Export Logs**
    - **Capture Screenshot**
    - **Copy All**
    - **Clear Logs**
    - **Refresh**
    - **Output Channel**
- Filters:
    - free-text search
    - level filter (all / error / failure / warn / info / debug)
    - source filter
    - time range (last hour / 24 hours / 7 days / all)
- Log entry card:
    - level badge
    - source
    - timestamp
    - index
    - message
    - expandable details/stack
    - copy-entry button
- Empty state explaining that only errors and failures are recorded.
- Live refresh when a new entry arrives while the panel is open.
- CSP with a nonce; no remote scripts or styles.
- Use VS Code theme variables so light and dark themes both work.

#### 4.4 Status bar

- Show `$(error) N` when `N > 0`; hide when zero.
- Tooltip: "N error/failure log entries. Click to view."
- Command: `logLens.showLogs`.
- Update when entries are added or cleared.

#### 4.5 Commands

Contribute these commands:

| Command                             | What it does                                       |
| ----------------------------------- | -------------------------------------------------- |
| `logLens.showLogs`                  | Open the webview panel                             |
| `logLens.emailLogs`                 | Open a pre-filled `mailto:` report                 |
| `logLens.exportLogs`                | Save a `.log` report                               |
| `logLens.clearLogs`                 | Confirm, then clear captured logs + output channel |
| `logLens.captureScreenshot`         | Render the panel to PNG and save it                |
| `logLens.generateDiagnosticsBundle` | Write a diagnostics report (logs + environment)    |
| `logLens.openSettings`              | Open this extension's settings                     |
| `logLens.addTestLog`                | Add a sample entry for demos and screenshots       |

Add **Email Logs** and **Show Logs** to the editor title for JavaScript/TypeScript files.
Add all log actions to a quick pick command.

#### 4.6 Email

- Use `vscode.env.openExternal(vscode.Uri.parse('mailto:...'))`.
- Recipient comes from `logLens.supportEmail`.
- Subject: `Log Lens error logs (N entries)`.
- Body: environment header + newest entries, truncated to a safe size.
- If the mail client cannot open, offer **Export Logs** instead.
- If the mail body is truncated, include a note pointing to Export Logs.
- Never send mail directly from extension code.

#### 4.7 Export

- `vscode.window.showSaveDialog` with a default filename such as
  `log-lens-errors-YYYY-MM-DD_HH-mm-ss.log`.
- Use `vscode.workspace.fs.writeFile` so remote workspaces work.
- Offer **Open File** and **Copy Path** after export.
- Include extension version, VS Code version, platform, workspace, and all entries.

#### 4.8 Screenshot capture ("screen generation")

Implement **Capture Logs Screenshot** in a privacy-safe, no-upload way. Choose one:

1. **In-webview DOM-to-image** (preferred): bundle a small DOM-to-image library in the
   webview, render the panel or selected card to a canvas, `toDataURL('image/png')`, send the
   base64 data to the extension, and write it to disk.
2. **Headless browser helper** (build-time only): generate documentation screenshots from
   HTML mockups with a script such as `scripts/capture-screenshots.js`.

The user-facing command should save a PNG such as:

```
log-lens-panel-2026-11-07_14-32-10.png
```

Also generate documentation screenshots for:

- marketplace installation
- the log panel
- the email flow
- the export flow
- screenshot capture
- the quick pick

Store them under `docs/screenshots/` and reference them in `README.md`.

#### 4.9 Diagnostics bundle

Create a file containing:

- extension name and version
- VS Code version
- OS/platform
- workspace folder names (not full file contents)
- captured logs
- redacted environment information
- optional user note prompt

Do not include source-code contents, secrets, or unrelated files.

#### 4.10 Redaction

Before persisting, emailing, exporting, or screenshotting, redact common patterns:

- `authorization: bearer ...`
- `api[_-]?key=...`
- `token=...`
- `password=...`
- `secret=...`
- long base64/hex strings that look like credentials

Keep a unit test for every redaction pattern.

### 5. Settings

| Setting                      | Type    | Default               | Description                                        |
| ---------------------------- | ------- | --------------------- | -------------------------------------------------- |
| `logLens.captureLevel`       | enum    | `error`               | Minimum level to capture: error, warn, info, debug |
| `logLens.errorOnly`          | boolean | `true`                | Capture only errors and failures                   |
| `logLens.maxEntries`         | number  | `200`                 | Maximum stored entries                             |
| `logLens.retentionDays`      | number  | `7`                   | Delete entries older than this                     |
| `logLens.supportEmail`       | string  | `support@example.com` | Email recipient for **Email Logs**                 |
| `logLens.autoOpenOnError`    | boolean | `false`               | Open the panel when a new error arrives            |
| `logLens.includeEnvironment` | boolean | `true`                | Include environment header in reports              |
| `logLens.screenshotFormat`   | enum    | `png`                 | png or jpeg                                        |
| `logLens.redactSecrets`      | boolean | `true`                | Redact common secret patterns                      |
| `logLens.logFiles`           | array   | `[]`                  | Optional glob patterns for external `.log` files   |
| `logLens.statusBar`          | boolean | `true`                | Show the error-count status bar item               |

### 6. Architecture

Suggested files:

```
src/extension.ts
src/core/LogStore.ts
src/core/LogCaptureService.ts
src/core/LogFilter.ts
src/services/LogPanelService.ts
src/services/LogReportService.ts
src/services/LogExportService.ts
src/services/LogEmailService.ts
src/services/LogScreenshotService.ts
src/services/DiagnosticsService.ts
src/services/StatusBarService.ts
src/services/ConfigurationService.ts
src/services/RedactionService.ts
src/ui/LogPanelHtml.ts
src/types/LogEntry.ts
src/test/...
```

Responsibilities:

- `LogStore`: in-memory list, persistence, trimming, retention, de-duplication.
- `LogCaptureService`: public API, logger integration, source registration.
- `LogFilter`: search, level, source, time-range filtering.
- `LogPanelService`: webview lifecycle, message protocol, live updates.
- `LogReportService`: build text reports and environment headers.
- `LogExportService`: save dialog + filesystem writes.
- `LogEmailService`: mailto URL construction and fallback.
- `LogScreenshotService`: render/save PNG.
- `DiagnosticsService`: bundle generation.
- `StatusBarService`: count badge.
- `ConfigurationService`: typed settings wrapper.
- `RedactionService`: secret redaction.

### 7. Webview message protocol

```ts
type WebviewMessage =
    | { command: 'email' }
    | { command: 'export' }
    | { command: 'screenshot' }
    | { command: 'copyAll' }
    | { command: 'clear' }
    | { command: 'refresh' }
    | { command: 'openOutput' }
    | { command: 'openSettings' }
    | { command: 'copyEntry'; id: string };
```

Use `panel.webview.onDidReceiveMessage` and validate `message.command` against this union.
Do not trust arbitrary strings from the webview.

### 8. Security and privacy

- No network code.
- No automatic uploads.
- Only local persistence.
- Email is a user-initiated `mailto:` handoff.
- Export and screenshots are user-initiated local file writes.
- Respect workspace trust for commands that run shells.
- Escape all log text before inserting it into HTML.
- Use a nonce-based CSP.
- Redact secrets before storage.
- Confirm before clearing logs.
- Explain in the README that logs may contain file paths and stack traces.

### 9. Testing

Required tests:

- store: add, trim, clear, persistence, retention, de-duplication
- filter: text, level, source, time range
- report: header, ordering, truncation, redaction
- email: mailto URL contains recipient, subject, and entries
- export: writes the report to the chosen path
- panel: HTML contains actions and escaped messages
- screenshot: calls the renderer and writes a PNG
- diagnostics: includes environment and logs, excludes secrets
- status bar: count, visibility, click command
- integration: activation registers all commands and the public API

Quality gates:

- `npm run typecheck`
- `npm run lint`
- `npm test`
- `npm run test:coverage`
- `npm run build:verify`
- `npm run package`

### 10. Acceptance criteria

- [ ] Installing the VSIX adds the extension without errors.
- [ ] Only errors/failures are captured by default.
- [ ] The status bar shows a count when entries exist and hides at zero.
- [ ] The panel opens, filters, searches, and refreshes correctly.
- [ ] A new entry appears in an already-open panel.
- [ ] Email Logs opens a pre-filled mail client.
- [ ] Export Logs writes a complete report.
- [ ] Capture Screenshot writes a valid PNG.
- [ ] Clear Logs asks for confirmation and clears both stores.
- [ ] Another extension can call `addLog` through the public API.
- [ ] Secrets are redacted in storage, email, export, and screenshots.
- [ ] README includes installation and workflow screenshots.
- [ ] The VSIX is packaged and contains the screenshots referenced by README.
- [ ] All tests and quality gates pass.

### 11. Suggested implementation order

1. Scaffold the extension, commands, settings, esbuild, lint, and tests.
2. Build the `LogEntry` type and `LogStore`.
3. Add the `LoggingService`-style capture facade and public API.
4. Build the status bar and command registrations.
5. Build the webview panel and HTML renderer.
6. Add filters, search, copy, and live updates.
7. Add report generation, email, and export.
8. Add redaction.
9. Add screenshot capture.
10. Add diagnostics bundle.
11. Add tests and coverage.
12. Add documentation screenshots.
13. Package version `1.0.0`.

### 12. Documentation requirements

README sections:

- What it does
- Install
- Quick start
- Show logs
- Email logs
- Export logs
- Capture a screenshot
- Clear logs
- Public API for other extensions
- Settings
- Privacy
- Troubleshooting
- Development

Include at least six images:

1. Install from the Extensions view
2. Log panel with entries
3. Email compose window
4. Export save dialog
5. Screenshot saved confirmation
6. Quick pick with log actions

### 13. Optional stretch goals

- Tail log files matched by `logLens.logFiles`.
- Group entries by correlation ID.
- Add a "copy as Markdown" action.
- Add a "copy as JSON" action.
- Add a "generate GitHub issue" action with a pre-filled body.
- Add a timeline sparkline by hour.
- Add a "pin entry" feature.
- Add per-source enable/disable toggles.
- Add a `registerLogSource` API for lazy log providers.
- Add a compact "Problems"-style tree view in the sidebar.

### 14. Final instruction to the coding agent

Implement the full feature set above. Do not stop at a scaffold or a mockup. Produce
working code, passing tests, a packaged VSIX, and documentation screenshots. Where this
brief is ambiguous, choose the option that keeps the extension local-only, privacy-safe,
and consistent with native VS Code UX. Do not add network code. Do not weaken workspace
trust. Do not ask the user to upload logs automatically.
