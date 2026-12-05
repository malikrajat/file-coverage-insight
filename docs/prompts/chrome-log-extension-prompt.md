# Prompt: build a standalone Chrome log companion extension

Use this document as a complete build brief for another coding agent. Replace the
placeholder names (`Log Lens`, `your-publisher`, `support@example.com`) before sending it.

Version in this brief: **1.1.0** — the agent should start at `1.0.0`, then make the
required minor bump to `1.1.0` and keep `manifest.json`, `package.json`, and
`CHANGELOG.md` in sync.

---

## Short copy-paste prompt

> Build a production-quality **Chrome Manifest V3 extension** called **Log Lens** that
> automatically captures, stores, displays, sends, screenshots, and exports error/failure
> logs. It must work as a standalone Chrome extension and be reusable by other extensions
> and web apps.
>
> Required features:
>
> - **Automatic capture** of extension errors, unhandled rejections, page errors
>   (opt-in), and network failures (opt-in). Capture only `error`/`failure` by default;
>   make the level configurable.
> - **Automatic logging** into a persistent ring buffer in `chrome.storage.local` with a
>   configurable maximum and retention window.
> - **Automatic opening** of the log UI on error, configurable as `never`,
>   `on-error`, or `always`. Prefer `chrome.sidePanel`, fall back to opening `logs.html`
>   in a tab if the side panel cannot be opened without a user gesture.
> - **Automatic sending** to a user-configured HTTPS endpoint on a schedule or immediately
>   on error, with retries, a dry-run preview, and an explicit opt-in.
> - **Manual actions**: Email Logs, Export Logs, Capture Screenshot, Copy All, Clear Logs.
> - **UI**: popup summary, side-panel log viewer with search/filters/time range, options
>   page, status badge with error count, notifications, and keyboard shortcut.
> - **Public API** via `chrome.runtime.onMessageExternal` so other extensions and approved
>   web origins can add log entries.
> - **Privacy**: never capture cookies, form data, auth headers, or page content. Redact
>   tokens, API keys, passwords, and bearer headers before storage, sending, or export.
>   Auto-send is opt-in and disabled by default.
> - **Screenshots**: capture the log panel with DOM-to-image, and optionally capture the
>   visible page with `chrome.tabs.captureVisibleTab`; download PNGs locally.
> - **Version**: set `manifest.json` and `package.json` to **1.1.0** (minor bump from
>   1.0.0), update `CHANGELOG.md`, and package a ZIP.
> - Include unit tests, Playwright E2E tests with the extension loaded, lint, typecheck,
>   build, and packaging scripts.
> - Update `README.md` with installation, auto-capture, auto-open, auto-send, email,
>   export, screenshot, privacy, and public-API documentation plus documentation images.
>
> Use TypeScript, Manifest V3, a service worker, strict types, a clean service
> architecture, and no analytics. Never send anything without explicit user consent.

---

## Full build brief

### 1. Mission

Build a **Chrome extension** that gives developers a focused place to collect and act on
logs from browser pages, the extension itself, and other extensions:

- capture errors and failures automatically without drowning in info/debug noise
- view them in a fast, filterable log viewer
- open the log UI automatically when something breaks
- send logs automatically to a user-configured endpoint
- email the report to the maintainer
- export the report as a file
- capture a screenshot of the log panel or the current page
- let other extensions and approved web origins feed logs into the same store
- keep everything local unless the user explicitly enables auto-send or clicks
  Email/Export

Suggested name: **Log Lens for Chrome**  
Suggested extension ID: `your-publisher.log-lens`  
Suggested package name: `log-lens-chrome`

### 2. Non-goals

Do not build:

- a cloud logging service
- an account system
- a backend that receives logs by default
- analytics or tracking
- cookie/session/form harvesting
- page-content scraping
- automatic sending without an explicit opt-in
- terminal or native-app log scraping

### 3. User stories

1. As a developer, I want errors from my browser extension and pages captured
   automatically so I do not have to reproduce them with the console open.
2. As a developer, I want only errors and failures recorded by default.
3. As a developer, I want the log viewer to open automatically when an error happens.
4. As a developer, I want logs sent to my own endpoint automatically on a schedule or
   immediately after a new error.
5. As a developer, I want to review, filter, search, copy, email, export, screenshot, and
   clear logs.
6. As a developer, I want logs to survive a browser restart.
7. As an extension author, I want to push entries into Log Lens from another extension.
8. As a web app, I want to push entries into Log Lens from an approved origin.
9. As a privacy-conscious user, I want a clear consent screen before any automatic send.
10. As a maintainer, I want a diagnostics report and screenshot I can attach to an issue.

### 4. Required feature set

#### 4.1 Automatic capture

Capture these sources:

- **Extension errors**:
    - `self.addEventListener('error', ...)`
    - `self.addEventListener('unhandledrejection', ...)`
    - wrapped async command/message handlers
- **Content-script errors** (opt-in through an optional host permission):
    - `window.addEventListener('error', ...)`
    - `window.addEventListener('unhandledrejection', ...)`
    - optionally `console.error` via a MAIN-world injected script, behind a setting
- **Network failures** (opt-in):
    - `chrome.webRequest.onErrorOccurred`
    - `chrome.webRequest.onCompleted` for HTTP status >= 400
    - never capture request bodies, cookies, auth headers, or response bodies
- **Manual API**:
    - internal message `LOG_LENS/ADD`
    - external message `LOG_LENS/ADD` from other extensions
    - page bridge from approved origins
- **Failure level**: use `failure` for failed commands, failed network calls, failed
  parses, failed downloads, failed auto-send attempts, and similar recoverable failures.

Default behavior:

- capture level: `error`
- `errorOnly: true`
- page-error capture: off until the user grants the optional permission
- network-failure capture: off until enabled in options

#### 4.2 Log model

```ts
export type LogLevel = 'error' | 'failure' | 'warn' | 'info' | 'debug';

export interface LogEntry {
    id: string;
    timestamp: string;
    level: LogLevel;
    source: string;
    message: string;
    details?: string;
    stack?: string;
    url?: string;
    tabId?: number;
    tabTitle?: string;
    metadata?: Record<string, unknown>;
}
```

Keep URL query strings out of logs by default. If a URL is included, store only origin +
pathname unless the user opts into full URLs.

#### 4.3 Storage

- Use `chrome.storage.local` for settings and logs.
- Keep a configurable maximum number of entries (default `200`).
- Keep a configurable retention window (default `7` days).
- De-duplicate identical consecutive entries within a short window.
- Trim the oldest entries first.
- Handle `chrome.storage` quota errors gracefully and fall back to a smaller buffer.
- Persist across browser restarts.
- Run redaction before persistence.

Optional: use IndexedDB if the user configures more than 1,000 entries, but keep the
public behavior identical.

#### 4.4 UI surfaces

**Popup**

- Current status: capture on/off, entry count, last error time.
- Buttons: **Open Logs**, **Email Logs**, **Export Logs**, **Capture Screenshot**,
  **Clear Logs**, **Settings**.
- Small live list of the latest 3 entries.

**Side panel / log page**

- Main log viewer opened by **Open Logs**.
- Header: title, entry count, latest timestamp.
- Actions: Email Logs, Export Logs, Capture Screenshot, Copy All, Clear Logs, Refresh,
  Settings.
- Filters:
    - free-text search
    - level filter (all/error/failure/warn/info/debug)
    - source filter
    - time range (last hour / 24 hours / 7 days / all)
- Entry card:
    - level badge, source, timestamp, index
    - message
    - expandable details/stack
    - copy-entry button
- Empty state explaining that only errors/failures are recorded.
- Live updates while open.
- Responsive layout for narrow side panels.
- Use CSS variables and `prefers-color-scheme` for dark/light themes.

**Options page**

- Capture level and error-only mode.
- Page-error capture toggle with an optional host permission request.
- Network-failure capture toggle.
- Auto-open mode: never / on-error / always.
- Auto-send: enabled, endpoint URL, method, headers (JSON), interval, send-on level,
  retries, timeout, and **Send Test Payload**.
- Support email.
- Max entries, retention days.
- Redaction toggle.
- Status badge toggle.
- Screenshot format and whether to capture full page or visible tab.
- Export settings / reset defaults.
- Privacy consent notice before enabling auto-send.

**Other surfaces**

- Toolbar badge: error count when > 0.
- Notification on new error, clickable to open the log UI.
- Keyboard shortcut via `chrome.commands` to open logs.
- Context menu: "Open Log Lens", "Capture Page Screenshot to Log Lens".

#### 4.5 Automatic opening

- Setting: `autoOpen: 'never' | 'on-error' | 'always'`.
- On a new error/failure:
    - if `never`, do nothing
    - if `on-error`, attempt to open the log UI
    - if `always`, open on every capture
- Preferred UI: `chrome.sidePanel.open({ tabId })`.
- Important: Chrome may require a user gesture for `sidePanel.open`. Implement a
  fallback chain:
    1. Try the side panel.
    2. If it fails, open `logs.html` in a new tab with `chrome.tabs.create`.
    3. Optionally show a notification with an **Open Logs** button.
- Do not spam tabs: if the log tab is already open, focus it instead.
- Add a short cooldown so a burst of errors opens the UI once.

#### 4.6 Automatic sending

- Disabled by default.
- Requires an explicit consent checkbox in options.
- Endpoint must be `https://` (allow `http://localhost` for development).
- Send either:
    - immediately after a new matching entry (debounced), or
    - on an interval using `chrome.alarms` (minimum 1 minute).
- Payload:

```json
{
    "extension": "log-lens-chrome",
    "version": "1.1.0",
    "sentAt": "2026-11-07T14:32:10.482Z",
    "entries": []
}
```

- Include a configurable `Authorization` header or custom headers.
- Retry failed sends with exponential backoff and a cap.
- Keep a small outbox so a failed send does not lose entries.
- Never block capture on a network request.
- Provide a **Send Test Payload** button that shows the exact JSON before sending.
- Show success/failure in the options page and record failures as `failure` entries.
- Never send cookies, page content, form values, or request bodies.

#### 4.7 Email

- Use a `mailto:` URL; Chrome will hand off to the OS mail client.
- Recipient comes from `supportEmail`.
- Subject: `Log Lens error logs (N entries)`.
- Body: environment header + newest entries, truncated to a safe size.
- If the mail client cannot open, offer **Export Logs**.
- Never send email directly from extension code.

#### 4.8 Export

- Build a `.log` report as a `Blob`.
- Use `chrome.downloads.download` with `saveAs: true`.
- Default filename: `log-lens-errors-YYYY-MM-DD_HH-mm-ss.log`.
- Offer **Copy Path** after download when possible.
- Include extension version, Chrome version, platform, and all entries.

#### 4.9 Screenshot capture

Implement two explicit actions:

1. **Capture Log Panel Screenshot**
    - Render the log panel DOM with a local DOM-to-image library.
    - Use `canvas.toDataURL('image/png')`.
    - Download via `chrome.downloads.download`.
    - Default filename: `log-lens-panel-YYYY-MM-DD_HH-mm-ss.png`.
2. **Capture Visible Page**
    - Use `chrome.tabs.captureVisibleTab`.
    - Requires `activeTab` and a user gesture; show a clear error otherwise.
    - Offer a confirm dialog before capturing a page because it may contain sensitive data.

Never upload screenshots anywhere.

#### 4.10 Clear logs

- Confirm with a modal in the side panel/popup.
- Clear captured entries and the outbox.
- Optionally leave a single `info` entry explaining that logs were cleared.
- Update the badge immediately.

#### 4.11 Public API

Support other extensions:

```ts
chrome.runtime.sendMessage('your-publisher.log-lens', {
    type: 'LOG_LENS/ADD',
    entry: {
        level: 'failure',
        source: 'my-extension',
        message: 'Coverage failed',
        details: '...',
    },
});
```

Handle it in `chrome.runtime.onMessageExternal`. Validate:

- sender ID is in an allow-list or the message explicitly opts in
- `level` is a valid `LogLevel`
- `message` is a non-empty string
- payload size is bounded

Support approved web origins through `externally_connectable` and/or a content-script
bridge with a strict origin allow-list. Document the API in the README.

### 5. Settings

| Setting                   | Type    | Default               | Description                               |
| ------------------------- | ------- | --------------------- | ----------------------------------------- |
| `captureLevel`            | enum    | `error`               | Minimum level: error, warn, info, debug   |
| `errorOnly`               | boolean | `true`                | Only errors and failures                  |
| `capturePageErrors`       | boolean | `false`               | Capture page errors (optional permission) |
| `captureNetworkFailures`  | boolean | `false`               | Capture failed HTTP requests              |
| `autoOpen`                | enum    | `on-error`            | never, on-error, always                   |
| `autoSendEnabled`         | boolean | `false`               | Enable automatic sending                  |
| `autoSendEndpoint`        | string  | `""`                  | HTTPS endpoint                            |
| `autoSendMethod`          | enum    | `POST`                | POST/PUT                                  |
| `autoSendHeaders`         | string  | `{}`                  | JSON object of headers                    |
| `autoSendIntervalMinutes` | number  | `5`                   | 0 = immediate/debounced                   |
| `autoSendLevel`           | enum    | `error`               | Minimum level to send                     |
| `autoSendRetries`         | number  | `3`                   | Retry count                               |
| `autoSendTimeoutMs`       | number  | `10000`               | Request timeout                           |
| `supportEmail`            | string  | `support@example.com` | Email recipient                           |
| `maxEntries`              | number  | `200`                 | Stored entries                            |
| `retentionDays`           | number  | `7`                   | Retention window                          |
| `redactSecrets`           | boolean | `true`                | Redact secrets                            |
| `statusBadge`             | boolean | `true`                | Show error count badge                    |
| `screenshotFormat`        | enum    | `png`                 | png/jpeg                                  |
| `includeEnvironment`      | boolean | `true`                | Include version/platform header           |

### 6. Permissions

Use the smallest permission set possible:

```json
{
    "permissions": [
        "storage",
        "alarms",
        "notifications",
        "downloads",
        "activeTab",
        "scripting",
        "sidePanel",
        "contextMenus"
    ],
    "optional_permissions": ["tabs", "webRequest"],
    "optional_host_permissions": ["http://*/*", "https://*/*"],
    "commands": {
        "open-logs": {
            "suggested_key": { "default": "Ctrl+Shift+L", "mac": "Command+Shift+L" },
            "description": "Open Log Lens"
        }
    },
    "side_panel": { "default_path": "sidepanel.html" }
}
```

Explain every permission in the README and options page. Request page/network capture
permissions only when the user turns those features on.

### 7. Architecture

Suggested files:

```
manifest.json
src/background/service-worker.ts
src/background/log-store.ts
src/background/log-capture.ts
src/background/auto-send.ts
src/background/auto-open.ts
src/background/commands.ts
src/background/message-router.ts
src/content/content-script.ts
src/content/page-error-bridge.ts
src/popup/popup.html
src/popup/popup.ts
src/sidepanel/sidepanel.html
src/sidepanel/sidepanel.ts
src/options/options.html
src/options/options.ts
src/logs/logs.html
src/logs/logs.ts
src/shared/types.ts
src/shared/settings.ts
src/shared/redaction.ts
src/shared/report.ts
src/shared/messaging.ts
src/ui/log-list.ts
src/ui/filters.ts
src/ui/dom-to-image.ts
src/test/...
```

Responsibilities:

- `service-worker`: lifecycle, event registration, message routing.
- `log-store`: persistence, ring buffer, trimming, retention, de-duplication.
- `log-capture`: page/extension/network capture, level filtering.
- `auto-send`: outbox, alarms, fetch, retries, test payload.
- `auto-open`: side panel/tab/notification fallback chain.
- `redaction`: secret patterns and URL sanitizing.
- `report`: text/JSON report generation.
- `ui/*`: shared rendering and DOM-to-image helpers.

### 8. Security and privacy

- No analytics, no tracking, no remote code.
- Auto-send is off by default and requires explicit consent.
- Never capture cookies, authorization headers, form values, request bodies, response
  bodies, or page text.
- Redact:
    - `authorization: bearer ...`
    - `api[_-]?key=...`
    - `token=...`
    - `password=...`
    - `secret=...`
    - long base64/hex strings that look like credentials
- Strip URL query strings by default.
- Validate all messages from content scripts and external senders.
- Escape all log text before inserting it into HTML.
- Use a strict CSP in extension pages.
- Confirm before page screenshots and before clearing logs.
- Explain in the README that logs can contain URLs, stack traces, and file paths.

### 9. Testing

Unit tests:

- store: add, trim, clear, persistence, retention, de-duplication, quota fallback
- filter: text, level, source, time range
- report: header, ordering, truncation, redaction
- email: mailto URL contains recipient, subject, and entries
- export: Blob/download call with the expected filename
- screenshot: renderer called, download called with a PNG
- auto-send: payload, retries, timeout, consent gate, test payload
- auto-open: side panel first, tab fallback, cooldown
- messaging: valid/invalid external messages, allow-list
- badge: count and hide-at-zero behavior

E2E tests with Playwright:

- load the unpacked extension with
  `--disable-extensions-except=dist --load-extension=dist`
- open the popup and side panel
- trigger a page error and assert it appears
- restart the context and assert persistence
- point auto-send at a local mock HTTPS/HTTP server and assert delivery
- export and screenshot downloads

Quality gates:

- `npm run typecheck`
- `npm run lint`
- `npm test`
- `npm run test:e2e`
- `npm run build`
- `npm run zip`

### 10. Acceptance criteria

- [ ] The unpacked extension loads without manifest or service-worker errors.
- [ ] Extension errors are captured automatically.
- [ ] Page errors are captured only after the optional permission is granted.
- [ ] Only errors/failures are captured by default.
- [ ] Logs persist across a browser restart.
- [ ] The badge shows the current error count and hides at zero.
- [ ] Auto-open uses the side panel when possible and falls back to a tab.
- [ ] Auto-send is disabled until consent, then sends to the configured endpoint.
- [ ] Failed auto-sends retry and remain in the outbox.
- [ ] Email opens a pre-filled mail client.
- [ ] Export downloads a complete `.log` report.
- [ ] Capture Log Panel Screenshot downloads a valid PNG.
- [ ] Capture Visible Page works only with permission and confirmation.
- [ ] Clear Logs requires confirmation and updates the badge.
- [ ] Another extension can add an entry through the public API.
- [ ] Secrets are redacted before storage, send, email, export, and screenshot.
- [ ] `manifest.json`, `package.json`, and `CHANGELOG.md` report **1.1.0**.
- [ ] README includes installation and workflow screenshots.
- [ ] All quality gates pass.

### 11. Suggested implementation order

1. Scaffold Manifest V3, TypeScript, lint, tests, build, and zip scripts.
2. Define the log model, settings, and `LogStore`.
3. Add service-worker capture and the message router.
4. Add the badge, notifications, and keyboard shortcut.
5. Build the popup and side-panel log viewer.
6. Add filters, search, copy, and live updates.
7. Add report generation, email, export, and clear.
8. Add redaction and URL sanitizing.
9. Add auto-open with the side-panel/tab fallback.
10. Add auto-send with consent, outbox, retries, and test payload.
11. Add screenshot capture.
12. Add the public API and external message validation.
13. Add tests, E2E, and coverage.
14. Add documentation screenshots.
15. Bump the minor version to `1.1.0`, update the changelog, and package the ZIP.

### 12. Documentation requirements

README sections:

- What it does
- Install (Chrome Web Store and Load unpacked)
- Permissions explained
- Automatic capture
- Automatic open
- Automatic send
- Viewing and filtering logs
- Email logs
- Export logs
- Screenshot capture
- Clear logs
- Public API for other extensions and approved origins
- Settings
- Privacy
- Troubleshooting
- Development

Include at least seven images:

1. Install / Load unpacked
2. Popup summary
3. Side-panel log viewer with filters
4. Options page
5. Auto-send settings and test payload
6. Email compose window
7. Export/screenshot result

### 13. Optional stretch goals

- Tail logs from approved origins through a content-script bridge.
- Group entries by correlation ID.
- Copy as Markdown or JSON.
- "Generate GitHub issue" with a pre-filled body.
- Timeline sparkline by hour.
- Pin important entries.
- Per-source enable/disable toggles.
- Offscreen document for heavier export/zip work.
- `chrome.runtime.onMessageExternal` allow-list UI.
- A DevTools panel for power users.

### 14. Final instruction to the coding agent

Implement the full feature set above. Do not stop at a scaffold or a mockup. Produce
working code, passing tests, a loadable unpacked extension, a packaged ZIP, and
documentation screenshots. Where this brief is ambiguous, choose the option that keeps
the extension local-only, privacy-safe, and consistent with Chrome Manifest V3 and Chrome
Web Store policies.

Do not add analytics. Do not add remote code. Do not send anything without explicit user
consent. Do not request broad host permissions until the user enables page or network
capture. Bump the version to **1.1.0** before packaging.
