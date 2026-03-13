# Flappy Antigravity

Flappy Antigravity is a local browser game built around one mechanic: every tap flips gravity instead of making the bird flap upward.

## How It Works

- Press `Space` or tap/click the game area to flip gravity.
- Pass through pipe gaps to score points.
- The run ends if you hit a pipe, the ceiling, or the ground.
- Your best score is stored locally in the browser.

## Running Locally

Open the project with any static server and visit the served URL in your browser.

Example:

```bash
python3 -m http.server 8000
```

Then open `http://127.0.0.1:8000/`.

## Files

- `index.html` contains the page structure and UI styling.
- `game.js` contains the rendering, gameplay loop, physics, and audio.
- `ui-controller.js` controls the menu and game-over overlays.

## Notes

- The game is fully client-side.
- No backend, login, or leaderboard is required.
