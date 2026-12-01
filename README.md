# SKIP LEVEL

**Climb the org chart.** An arcade game about corporate life. Hop every box on the org chart to endorse it, then hop the department head to get promoted. Eight floors, from the intern pit to the Boardroom. A sequel to *Bored Ball*.

### [▶ Play it in your browser](https://savvyoverthinking.github.io/skip-level/)

Keyboard, gamepad or phone. No build step and no dependencies.

## How to play

| Hop | Keys |
|---|---|
| ↗ up-right | `↑` or `W` or numpad `9` |
| ↘ down-right | `→` or `S` or numpad `3` |
| ↙ down-left | `↓` or `A` or numpad `1` |
| ↖ up-left | `←` or `Q` or numpad `7` |

Gamepad d-pad or stick works too, and on a phone you tap the box you want to hop to. `Enter` starts, `P` pauses, `M` mutes, `C` toggles the CRT, `F` goes fullscreen.

- **Endorse every box.** Landing on a box endorses it. You start bottom-left, at the bottom of the org.
- **Then ask the boss.** When the floor is done, the department head's door opens: hop onto them for your promotion. A finished floor is locked, so the walk up can't undo it.
- **Don't ask too early.** Interns love questions ("GREAT QUESTION!", +50). Middle management bounces you back to the start ("NOT READY YET.", −250). On the executive floors it costs a Sick Day ("LET'S TAKE THIS OFFLINE.").
- **Don't hop off the edge.** It's a long way down.
- **Ride the Fast Track.** The elevators on the sides carry you to the top. Micromanagers can't ride them, so a Micromanager chasing you follows you off the edge: REASSIGNED! +500.
- **Lives are Sick Days.** You get one more every 10,000 Prestige (up to six).

### Who's who

- **Asks** ("quick question…") bounce down the chart. Interns collect them for points. Everyone else should dodge.
- **The Micromanager** arrives as a calendar invite, hatches on the bottom row ("GOT A MINUTE?") and chases you.
- **Credit Takers** wander the chart un-endorsing your boxes. Catch them for +300.
- **Company Holiday** freezes everybody, management included.

## The floors

| # | Floor | The twist |
|---|---|---|
| 1 | Interns | Asks are collectible, and asking early earns a bonus |
| 2 | Sales | Asks turn lethal; every box needs two hops to make quota; commission coins; a gong |
| 3 | Brand & Marketing | Halfway through, a rebrand resets the chart to the new brand colours |
| 4 | Product | Toggle: hopping a finished box un-finishes it |
| 5 | Director Floor | Credit Takers in force, and asking early now costs a Sick Day |
| 6 | VP Floor | Two hops per box, and a third undoes one |
| 7 | C-Suite | Toggle, with two Micromanagers |
| 8 | The Boardroom | All of it |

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

Plain JavaScript, no framework. The playfield is a 384×288 canvas, upscaled through a WebGL CRT shader (curvature, scanlines, aperture grille, bloom) with a plain 2D fallback. Sound and music are synthesized live with Web Audio. There are no audio or image files.

| File | What it does |
|---|---|
| `src/levels.js` | The eight floors as data: size, rule mode, enemy spawn rates and speeds, Fast Track spots, colours, music |
| `src/game.js` | Game rules and state machine (attract, intro, play, dying, promoted, acquired, game over, initials). No drawing code |
| `src/board.js` | Org-chart lattice geometry |
| `src/render.js` | Draws the current game state: floor backgrounds, cards, sprites, HUD, overlays, attract pages |
| `src/sprites.js` | Pixel sprites and procedurally generated employee faces |
| `src/font.js` | The 5-pixel bitmap font |
| `src/audio.js` | Synthesized sound effects and a step sequencer for each floor's music |
| `src/crt.js` | The CRT post-process |
| `src/input.js` | Keyboard, gamepad and touch |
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

Game design by Marc (SavvyOverthinking). Code written with Claude. Every character is an original. No coffee was harmed, though several Micromanagers were reassigned.
