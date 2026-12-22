# SKIP LEVEL

[![Skip Level teaser: the intern climbs eight floors, meets the Micromanager, and gets acquired](media/teaser.gif)](https://savvyoverthinking.github.io/skip-level/media/skip-level-teaser.mp4)

**[🔊 Watch the full teaser with sound](https://savvyoverthinking.github.io/skip-level/media/skip-level-teaser.mp4)** (2:20)

**Climb the org chart.** An arcade game about corporate life. Hop every box on the org chart to endorse it, then hop the department head to get promoted. Eight floors, from the intern pit to the Boardroom. A sequel to *Bored Ball*.

### [▶ Play it in your browser](https://savvyoverthinking.github.io/skip-level/)

Keyboard, gamepad or phone. No build step and no dependencies.

## How to play

| Do this | Keys |
|---|---|
| Aim left or right | `←` `→` or `A` `D` |
| Hop up or down, toward the side you're facing | `↑` `↓` or `W` `S` |
| Hop a diagonal directly | two arrows together, or `Q` `E` `Z` `C`, or numpad `7` `9` `1` `3` |
| Mouse | click a box, or hold the button to keep hopping toward the pointer |

Key caps on the board show where `↑` and `↓` will take you. A hop that would leave the board uses the other side if there's a box there; otherwise you teeter and stay put. To board the Fast Track, aim at it first. A gamepad works the same way, and on a phone you tap.

`Enter` starts, `P` pauses, `M` mutes, `V` toggles the CRT, `F` goes fullscreen. `K` switches to classic keys: arrows rotated 45° (`↑` is ↗, `→` is ↘, `↓` is ↙, `←` is ↖), and the edge kills.

- **Endorse every box.** Landing on a box endorses it. You start bottom-left, at the bottom of the org.
- **Then ask the boss.** When the floor is done, the department head's door opens: hop onto them for your promotion. A finished floor is locked, so the walk up can't undo it.
- **Don't ask too early.** Interns love questions ("GREAT QUESTION!", +50). Middle management bounces you back to the start ("NOT READY YET.", −250). On the executive floors it costs a Sick Day ("LET'S TAKE THIS OFFLINE.").
- **Ride the Fast Track.** The elevators on the sides carry you to the top. Micromanagers can't ride them, so a Micromanager chasing you follows you off the edge: REASSIGNED! +500.
- **Lives are Sick Days.** You get one more every 10,000 Prestige (up to six).

### Who's who

Color is the rule book: **red hits you, purple hunts you, green is yours to grab.** The box something is about to land on lights up in its color.

- **Asks** are the red balls bouncing down the chart. Dodge them. On the intern floor they're green, and you collect them.
- **The Micromanager** arrives as a purple calendar invite, hatches on the bottom row ("GOT A MINUTE?") and chases you with a very large magnifying glass.
- **Credit Takers** wear green suits, carry your trophy and un-endorse your boxes. Catch them for +300.
- **Company Holiday** is the palm tree. Grab it and everybody freezes, management included.

Between floors, an intermission shows the next floor's rule on a little org chart. The first time you meet each character, time slows to a stop, a spotlight picks it out, and the camera zooms in on it in 3D while it's explained. Press a key when you're ready and the game picks up exactly where it froze. The browser remembers who you've met. On the title screen, `1`–`9` replay them.

## The floors

| # | Floor | New here | The rule |
|---|---|---|---|
| 1 | Interns | Friendly green asks | Hop every box; asking early earns a bonus |
| 2 | Sales | Red asks; commission coins | Quota: every box needs two hops |
| 3 | Brand & Marketing | The Micromanager | Halfway through, a rebrand resets the chart |
| 4 | Product | Company Holiday | Toggle: hopping a finished box un-finishes it |
| 5 | Director Floor | Credit Takers | Asking early now costs a Sick Day |
| 6 | VP Floor | | Two hops per box, and a third undoes one |
| 7 | C-Suite | Two Micromanagers | Toggle |
| 8 | The Boardroom | Everyone | All of it |

Clear the Boardroom and you get **ACQUIRED**: back to intern orientation at a bigger company, everything faster, Prestige intact. Your score is Prestige, your title inflates as you climb (Intern → Associate → … → Chief Synergy Officer → CEO), and your badge upgrades from lanyard to key card to gold key card to black card.

## Run it

```sh
python3 -m http.server 8000     # then open http://localhost:8000
```

Double-clicking `index.html` works too (high scores need a browser that allows localStorage on `file://`).

The live game is served by GitHub Pages from the `gh-pages` branch. A small workflow (`.github/workflows/publish.yml`) copies `main` to `gh-pages` on every push, so anything pushed to `main` goes live a minute or two later.

To make a single self-contained HTML file with everything inlined (for hosts that want one file):

```sh
node tools/bundle.mjs           # writes dist/skip-level.html
```

## How it's built

Plain JavaScript, no framework. The playfield is a 384×288 canvas, upscaled through a WebGL CRT shader (curvature, scanlines, aperture grille, bloom) with a plain 2D fallback. Sound and music are synthesized live with Web Audio. The game uses no audio or image files (`media/` is just the teaser).

| File | What it does |
|---|---|
| `src/levels.js` | The eight floors as data: size, rule mode, enemy spawn rates and speeds, Fast Track spots, colours, music |
| `src/game.js` | Game rules and state machine (attract, intro, play, dying, promoted, acquired, game over, initials). No drawing code |
| `src/board.js` | Org-chart lattice geometry |
| `src/render.js` | Draws the current game state: floor backgrounds, cards, sprites, HUD, overlays, attract pages |
| `src/models.js` | The cast as 3D models |
| `src/soft3d.js` | A small software 3D renderer (no WebGL): depth buffer, banded shading, dithered 15-bit color, outlines |
| `src/cine.js` | The cinematics: camera paths, choreography, titles |
| `src/sprites.js` | In-game sprites, pre-rendered from the 3D models at boot, and generated employee faces |
| `src/font.js` | The 5-pixel bitmap font |
| `src/audio.js` | Synthesized sound effects and a step sequencer for each floor's music |
| `src/crt.js` | The CRT post-process |
| `src/input.js` | Keyboard, mouse, gamepad and touch |
| `src/bot.js` | The demo player (also drives the automated playtests) |
| `src/scores.js` | High-score table in localStorage |
| `src/main.js` | Boot and the fixed-step (120 Hz) game loop |

### Notes for a down-port

Rules and drawing are separate on purpose, so a port to a smaller machine can reuse the design without the effects.

- **The board is a lattice, not a tree.** Row `r` has `r + 1` boxes, with `(0,0)` the department head. Every box has two bosses above and two reports below, a matrix org. The four hops change `(row, col)` by ↖ `(−1,−1)`, ↗ `(−1,0)`, ↙ `(+1,0)` and ↘ `(+1,+1)`. Anything outside `0 ≤ c ≤ r < rows` is off the edge.
- **Fast Track `L,k`** is boarded by hopping ↖ from `(k,0)`. **`R,k`** is boarded by hopping ↗ from `(k,k)`. Both drop you on row 1.
- **Timing:** a hop takes 0.3 s plus a 0.045 s pause. Enemy hop intervals are per floor in `levels.js` (`step`).
- **Every floor is one data record.** A port can drop the backgrounds and keep the rules.

### Playtesting from the console

```js
SL.debug.god()      // invincible (deaths are counted in SL.debug.game.godHits)
SL.debug.bot()      // let the bot play
SL.debug.skip(5)    // jump to a floor (0–7)
SL.debug.speed(4)   // run at 4× speed
SL.debug.sim(60)    // simulate 60 seconds instantly
```

## Credits

Game design by Marc (SavvyOverthinking). Code written with Claude. Teaser music by Marc, made with Suno from a chiptune theme written for the game. Every character is an original. No coffee was harmed, though several Micromanagers were reassigned.
