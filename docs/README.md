# Overlord docs site (GitHub Pages)

This folder is a **self-contained GitHub Pages site** — a single `index.html` (no build
step, no Jekyll, no dependencies) that renders the Overlord setup & deployment guide.

## Enable it (one time)

1. Push this repo to GitHub.
2. Go to **Settings → Pages**.
3. Under **Build and deployment → Source**, choose **Deploy from a branch**.
4. Set **Branch** to `main` and the folder to **`/docs`**, then **Save**.
5. Wait ~1 minute. Your guide is live at:

   ```
   https://<your-org-or-user>.github.io/<repo-name>/
   ```

That's it. Any push that changes `docs/index.html` republishes automatically.

## Files

| File         | Purpose                                                            |
| ------------ | ------------------------------------------------------------------ |
| `index.html` | The guide itself — inline CSS/JS, responsive, light/dark aware.    |
| `.nojekyll`  | Tells Pages to serve files as-is (skip Jekyll processing).         |
| `README.md`  | This file (not published — Pages serves `index.html` as the root). |

## Keeping it in sync

The canonical, always-current instructions live in the repo [`README.md`](../README.md).
`docs/index.html` mirrors that content in a browsable form — when the deployment steps
change, update both.

## Private repo?

GitHub Pages for private repositories requires **GitHub Enterprise Cloud** (or making the
repo public). If the repo stays private on a non-Enterprise plan, read the guide directly
from the repo `README.md` instead, or open `docs/index.html` locally in a browser.
