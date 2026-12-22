# Drawing

A small personal drawing app built with HTML, CSS, and vanilla JavaScript. No build step or backend is needed.

**[Open the live app → drawing-opal-kappa.vercel.app](https://drawing-opal-kappa.vercel.app/)**

## Features

- Draw with a mouse, pen, or touch. Change the brush color and size, or use the eraser.
- Clear the canvas and undo the clear before drawing again.
- Save drawings to a local gallery or download the current canvas as a PNG.
- Open saved drawings in a detail view, browse with arrows, and delete them.
- Switch between Editor and Gallery with links or browser back/forward buttons.

## Run locally

From the project folder, run:

```sh
python3 -m http.server 8000
```

Open [localhost:8000/index.html](http://localhost:8000/index.html) in a modern browser. Node.js is only needed for tests.

## Tests

Install Node.js and Python 3, then run:

```sh
npm ci
npx playwright install --with-deps chromium
npm test
```

Playwright starts its own server on port 8001 and uses isolated browser storage, keeping personal drawings separate. The browser tests also run in GitHub Actions on pushes and pull requests.

## Storage, offline use, and updates

Saved drawings stay in IndexedDB in the same browser profile and site address. localStorage tracks image IDs. There is no upload or sync. Saved drawings survive reloads, but deleting them or clearing site data removes them. Download PNG copies to keep a backup.

The current canvas is kept as a separate IndexedDB draft after each stroke and clear/undo action. Once stored, it survives reloads and closing the tab, and restores when the app loads. Saving moves it to the gallery, clears the canvas, and opens the saved drawing. Downloading leaves it unchanged. Storage failures or clearing site data can still lose the draft.

Once the app has loaded, keep the tab open to draw, save, and browse offline. An indicator shows when the browser reports no connection. There is no service worker, so opening or reloading offline is not guaranteed. Reload while online to load app updates; saved drawings remain in browser storage.

## Files

- `index.html` — app layout and entry point.
- `js/` — drawing, gallery, navigation, storage, and feedback modules.
- `css/` — shared styles and styles for each view.
- `assets/` — icons, feedback sound, and the screenshot below.
- `tests/` — Playwright browser regressions; `.github/workflows/` runs them in CI.

## Screenshot

![Editor with brush controls and a landscape drawn on the canvas](assets/screenshot.png)
