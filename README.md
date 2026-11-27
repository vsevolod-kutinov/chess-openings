# Openings

Opening lines with comments, as a Telegram Mini App / home-screen web app.

- `pgn/` — sources (one opening per file, `[Orientation "black"]` flips the board)
- `build.py` — turns PGN into `docs/openings.json` (every node carries its FEN, so the page has no chess logic)
- `docs/` — the static site served by GitHub Pages: `app.js` (viewer), `style.css`, `sw.js` (offline)

Add an opening: drop a PGN into `pgn/`, run `~/Projects/chesslab/.venv/bin/python build.py`, commit, push.
