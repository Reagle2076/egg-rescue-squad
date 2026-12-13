# Egg Rescue Squad

[![Egg Rescue Squad – watch the trailer](screenshots/01_Egg_Rescue_Squad.jpg)](https://youtu.be/MDy91keavBo)

**▶ [Watch the gameplay trailer (56 s)](https://youtu.be/MDy91keavBo)**

**A tiny team on tiptoe.** The dragons stole our eggs! Sneak into their lairs while they sleep and carry every egg home. Each egg you rescue hatches a new robot friend, and your squad grows from two little bots into a family of eighteen.

## Play

**▶ [Play in your browser](https://reagle2076.github.io/egg-rescue-squad/)** — no download needed.

To play offline:

1. Click **Code → Download ZIP** above and unzip it.
2. Double-click **`index.html`**.

The game runs offline in your browser. You don't need to install anything or go online. Chrome or Edge with hardware acceleration works best. Press **F11** for full screen.

The game starts in English. Use the globe button on the main menu to switch to Simplified Chinese.

## How to play

You only need the mouse.

| Action | What happens |
|---|---|
| Click inside the blue ring | **Tiptoe**: slow and almost silent |
| Click between the rings | **Walk** |
| Click outside the orange ring | **Dash**: fast and loud, uses stamina |
| Hold the mouse button | The squad follows your pointer |
| Walk up to an egg | Your bots lift it. Bring it to the nest marked **Home** to hatch it |
| **Space**, **P** or **Esc** | Pause |
| **V** | Switch between following the squad and the whole map |
| **M** | Music and sound on or off |

Each level gives you three stars: **save every egg**, **let the dragons sleep**, and **beat the target time**. Between levels, spend the coins you find in the **Workshop** on parts: Power Arm, Soft Pads, Shield and Lullaby Bell.

More tips are in [HOW_TO_PLAY.md](HOW_TO_PLAY.md).

## Highlights

<table>
  <tr>
    <td><img src="docs/images/carry-home.gif" alt="Carrying an egg home"><br><sub>Tiptoe past a sleeping dragon and carry the egg home</sub></td>
    <td><img src="docs/images/dragon-wakes.gif" alt="The dragon wakes up"><br><sub>Too much noise wakes the dragon</sub></td>
  </tr>
  <tr>
    <td><img src="docs/images/fire-chase.gif" alt="Fire-breathing chase"><br><sub>An awake dragon chases the squad and breathes fire</sub></td>
    <td><img src="docs/images/mother-dragon.gif" alt="Sneaking past the Dragon Mother"><br><sub>Level 5: the squad carries the last egg past the Dragon Mother</sub></td>
  </tr>
  <tr>
    <td><img src="docs/images/family-photo.gif" alt="Family photo ending"><br><sub>Ending: the whole family together</sub></td>
    <td></td>
  </tr>
</table>

## Five dragon lairs

| ![Moss Hollow](screenshots/03_First_Rescue.jpg)<br>1. Moss Hollow | ![Coin Gallery](screenshots/04_Coin_Gallery.jpg)<br>2. Coin Gallery |
|:---:|:---:|
| ![Bat Grotto](screenshots/05_Bat_Grotto.jpg)<br>**3. Bat Grotto** | ![Twin Lava Bridges](screenshots/06_Twin_Lava_Bridges.jpg)<br>**4. Twin Lava Bridges** |
| ![Mother's Nest](screenshots/07_Mothers_Nest.jpg)<br>**5. Mother's Nest** | ![Family photo](screenshots/08_Family_Photo.jpg)<br>**Family photo** |

## How It Was Made

This is a solo project that I designed and directed, built together with AI tools over about ten days (December 4–13, 2026).

- **Me (Dawei Chi):** the game idea, game design and all creative decisions. I playtested every version and decided what to keep, cut or change.
- **Gemini 4 Neon:** first art assets and the first playable version
- **Claude Opus 5.5:** gameplay work up to the prototype version
- **GPT-6.3:** the final paper-cut visual upgrade

**Where the idea came from.** I had three unfinished prototypes, each with one problem the others solved: a cave expedition game where gold had nothing left to buy, a robot-breeding game where new robots had nothing to do, and a space-cat journey where the choices were too easy. Egg Rescue Squad joins them: every egg you rescue hatches a new robot, and a bigger squad can lift heavier eggs.

**Key decisions along the way** (see the version tags below):
- **Many bots, one squad.** I wanted a whole robot squad rather than a single thief, so the squad itself grows as the reward.
- **Speed vs. noise.** Dashing is loud and can wake a dragon, tiptoeing is quiet but costs time, and a heavy load slows the squad and makes it noisier. Every rescue is one trade-off.
- **Keyboard to mouse (v4).** The squad now goes wherever you click, with three speeds set by how far you click.
- **A less "AI-looking" art style (v7).** I compared several art directions and picked a hand-made paper-cut look, so every asset shares one style.

## Source code

The playable `index.html` is built from the [`source`](source/) folder. [source/README.md](source/README.md) explains how to rebuild it and run the tests.

## Version history

Every version has a tag. To see an older one, open the branch menu above the file list, choose **Tags**, and pick a version.

| Tag | Version | Date |
|---|---|---|
| `v1` | First art direction and single-room prototype | 2026-12-04 |
| `v2` | Five-night stealth prototype with keyboard controls | 2026-12-07 |
| `v3` | Squad prototype: bots carry over between levels | 2026-12-09 |
| `v4` | Mouse controls, hatching new bots and the parts workshop | 2026-12-11 |
| `v5` | Carrying eggs overhead, bots that find their way back, tense music | 2026-12-11 |
| `v6` | Prototype polish: part icons, bigger workshop, red Dragon Mother | 2026-12-12 |
| `v7` | **Paper-cut edition**: new art, English and Chinese, five lairs, family photo | 2026-12-13 |
