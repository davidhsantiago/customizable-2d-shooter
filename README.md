# customizable 2d shooter

A dependency-free 2D browser target shooter written in HTML, CSS and vanilla JavaScript using the Canvas API.

## Run locally
Extract the ZIP and open index.html in your browser, or serve this folder:
```sh
python3 -m http.server 8080
```
Then open http://localhost:8080.

## Controls
- Click/tap targets to shoot. Center hits earn 150 points; normal hits earn 100.
- Every three consecutive hits adds a combo bonus, capped at 100 bonus points per hit.
- Click outside a target to miss and reset the streak.
- Esc: pause/resume. Enter: start/resume (when focus is not on another button).
- Configure difficulty and duration before the round. Best scores are saved per mode/duration in localStorage.

## Replace assets
Use Customize assets for temporary in-browser uploads, or put files in assets/ and edit assets/config.js to make changes permanent:
```js
window.GAME_ASSETS = {
  target: "assets/my-target.png",
  background: "assets/my-background.jpg",
  crosshair: "assets/my-crosshair.png",
  shot: "assets/shot.wav",
  hit: "assets/hit.wav"
};
```
Use a square transparent target (recommended 256x256) and crosshair image. The target's circular hitbox remains the same regardless of its graphic, with the center 30% of its radius serving as a bullseye. Landscape backgrounds fill the arena with crop-to-cover. Empty paths use canvas-drawn graphics or silent audio. Audio files are optional and need to be supplied by you.

You can also import a ZIP bundle from your PC or a URL inside **Customize assets**. The ZIP should include either:
- `config.json` with the same keys as `window.GAME_ASSETS`, or
- `config.js` with a `window.GAME_ASSETS = { ... }` object.

The config file can live in any ZIP subfolder. Non-empty asset paths are resolved relative to that config file's folder and must point to files present in the ZIP.

## Files
- index.html: page and game UI
- style.css: responsive arcade theme
- game.js: targets, input, scoring, timer, assets and drawing
- assets/config.js: graphic and audio paths

No frameworks or backend required. Uploaded assets stay in the current tab.
