# Documentation screenshots

These images show the main installation and error-log workflows in File Coverage Insight 1.1.0.

| Image                                                    | Shows                                                                                       |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| [01-marketplace-install.png](01-marketplace-install.png) | Finding the extension in the Extensions view and clicking **Install**                       |
| [02-coverage-overview.png](02-coverage-overview.png)     | Coverage in the editor, plus the **Email error logs** and **Show error logs** title buttons |
| [03-error-log-panel.png](03-error-log-panel.png)         | The **Error & failure logs** panel with Email, Export and Clear actions                     |
| [04-email-logs.png](04-email-logs.png)                   | The pre-filled email to `mr.rajatmalik@gmail.com`                                           |
| [05-export-logs.png](05-export-logs.png)                 | The **Export Error Logs** save dialog                                                       |
| [06-quick-actions.png](06-quick-actions.png)             | The coverage quick pick with the four error-log actions                                     |

## Embedded in the README

The main [README](../../README.md#screenshots) embeds these images, and `.vscodeignore`
includes `docs/screenshots/*.png` so the Marketplace page can render them.

## Regenerating the images

The screenshots are rendered from the HTML sources in [`source/`](source/). They are
deliberate VS Code-style mockups, which keeps the documentation consistent across
platforms and avoids capturing unrelated local editor state.

```bash
# 1. Start the static server (serves source/ on http://127.0.0.1:4173)
node docs/screenshots/source/serve.js

# 2. Render each page with a headless Chromium browser.
#    On Windows, Edge is usually installed at:
#    C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe
msedge --headless=new --disable-gpu --no-sandbox --hide-scrollbars ^
  --window-size=1460,1000 --force-device-scale-factor=1 ^
  --screenshot=docs/screenshots/03-error-log-panel.png ^
  http://127.0.0.1:4173/03-error-log-panel.html
```

Use the same command for each HTML file, changing the input file and output name.
The `source/` folder is intentionally excluded from the VSIX; only the PNGs are shipped.
