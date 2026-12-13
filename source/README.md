# Egg Rescue Squad source

The playable `../index.html` is a single offline file built from this folder. Rebuilding needs [Node.js](https://nodejs.org/) and no internet connection.

## Build

```
node build.cjs
```

This regenerates `../index.html`.

```
node build.cjs --dev
```

This builds `preview.html` with a fixed-step test hook. The hook exists only in this dev build.

## Tests

| Command | What it checks |
|---|---|
| `node route.test.cjs` | Level 1 with 64 random seeds: lifting eggs, hatching and the three-star flow |
| `node progression.test.cjs` | Timer edges, hatching several eggs, replays, older saves and clearing all five levels in a row |
| `node carry.test.cjs` | Lifting and turning with 1 to 8 bots on open ground |
| `node language.test.cjs` | Paired English and Chinese strings, plurals, bot names, switching language mid-game and older saves |
| `node depth.test.cjs` | Draw order of objects in all five levels, view culling, sleeping dragons and two-bot carries |

## Files

- **Text**
  - `js/text.js` holds the Chinese strings and `js/english.js` the English ones.
  - Extra strings for the Workshop and the family photo are in `js/menu-text.js`.
  - `js/language.js` runs the language menu and remembers the choice.
  - `language.css` adjusts layout for English.
- **Game logic**
  - `js/game.js` has the gameplay rules, `js/levels.js` the levels and `js/audio.js` the sound.
  - `js/loop.js` steps the simulation at 60 Hz.
- **Drawing**
  - `js/art.js` draws the paper-cut map, the squad and the carrying poses.
  - Ground, bridge boards and alert ranges are drawn first. Standing objects are sorted by where they touch the ground in `Art.depthQueue`. Bots carrying an egg, their arms and the egg are drawn as one group. Attack warnings and control hints stay on top.
- **Interface**
  - `js/ui.js` and `hud.css` handle the HUD panels and input.
  - `menus.css` and `menu-decor.js` style the title screen and menus.
  - `js/render.js` handles the camera, click positions, the movement rings and danger warnings.
- **Dragons**: `paper/` holds the dragon model, its motion, a software renderer and the prebuilt bundle.

## Sleeping dragon poses

The 25 breathing poses of the sleeping dragon are prerendered from the same 3D model. You only need to redo this after changing the model or its materials, not after changing levels or menus.

1. Run `node build.cjs --rig --dev`.
2. Open `paper/bake-sleep.html` in Chrome with hardware acceleration and click **Render sleep atlas**.
3. Put the exported `sleep-poses.webp` back in `paper/`.
4. Run `node build.cjs`.

## Rebuilding the dragon model

Rebuilding the dragon model needs the `three` and `esbuild` packages. Install them in a `node_modules` folder here, or set the `LAB_MODULES` environment variable to a `node_modules` folder that has both. Then run `node build.cjs --rig`.
