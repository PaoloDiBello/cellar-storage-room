# Cellar storage room — a parametric study

[![CI](https://github.com/PaoloDiBello/cellar-storage-room/actions/workflows/ci.yml/badge.svg)](https://github.com/PaoloDiBello/cellar-storage-room/actions/workflows/ci.yml)

**A small storage room defined as data. Move a dimension and the geometry, the
clearances and the verdict all rebuild from the same numbers — no drawing to
redraw, no spreadsheet to keep in sync.**

**[Open the live model →](https://paolodibello.github.io/cellar-storage-room/)** — GitHub
Pages serves the repository root, so pushing a rebuilt `index.html` is the
deploy.

![3D view of the room](docs/screenshots/iso.jpg)

Built with three.js, TypeScript (strict) and Vite, and shipped as one
self-contained HTML file that opens offline by double-click.

## Contents

- [A real room, not a demo](#a-real-room-not-a-demo)
- [What it does](#what-it-does)
- [The showcase layer](#the-showcase-layer)
- [Quick start](#quick-start)
- [The idea](#the-idea)
- [Using the view](#using-the-view)
- [Build sheet](#build-sheet)
- [Stack](#stack)
- [Project layout](#project-layout)
- [Commands](#commands)
- [Documentation](#documentation)

## A real room, not a demo

The room exists: a cellar store 1.50 × 3.30 × 2.20 m, fitted with an L-shaped
laminate top on chrome legs and two runs of white shelves. The model was drawn
from the plan, then reconciled against photographs of the finished job — so its
details are the ones on site rather than the ones a generic kitchen generator
would invent:

- the top is **mitred** at the corner under a metal jointing strip, with the two
  runs cut from separate boards;
- the back wall carries **one** shelf: the lower board stops square at the
  corner, which is why the wall above the socket is clear;
- **flat oval chrome legs** with paper labels, white skirting on three walls, and
  white marble-effect laminate with fine grey veining;
- the things actually stored in it: the orange trug, the yellow crate, a
  three-high stack of clear Really Useful boxes, the lawnmower carton on the top
  shelf, and the tarpaulin, hose and cable reel in the knee space.

## What it does

- **Live dimensions.** Width, length, height, worktop height and depth are
  inputs; the room, its contents, its door and its dimension lines rebuild on
  every keystroke or slider drag.
- **Answers, not just pictures.** A verdict panel computes clear walkway, door
  swing, knee space, shelf headroom and the gap beside the stored ladder from
  the same `Derived` object the geometry is built from.
- **Refuses impossible rooms.** Every clamp is a physical claim and reports
  itself in the panel instead of quietly moving the plan.
- **Four framed views** — dollhouse, plan, eye-level entrance and a wall
  elevation — plus PNG export, shareable URLs and keyboard control.
- **Renders on demand.** A frame is drawn only for a camera change, a view or
  dimension edit, or a resize. Orbit inertia and camera tweens schedule their
  own frames until they settle, and an idle room costs no GPU or main thread.
- **A command palette that teaches the app.** `Ctrl/⌘ K` (or `/`, or the
  Commands button) lists every action in one searchable list: views, toggles,
  deliverables, camera and reset. Typing "pdf" finds the build sheet.
- **A guided tour and first-load motion.** `T` plays the four framed views with
  a caption each; on load the camera settles into frame and the panel rises in.
  Both respect `prefers-reduced-motion`.
- **A complete control surface.** Shareable URLs and a one-click Share link,
  PNG export, a fullscreen button, a collapsible panel remembered across
  reloads, a two-click reset to defaults, and polite toast confirmations.
- **Materials built from the photographs.** The room is lit by a PMREM-filtered
  environment rendered from its own ceiling, walls and floor, so the chrome
  legs, satin lever and brass screws reflect, the laminate has a polished sheen,
  and the marble carries cloudy grey islands edged with broken fracture seams.
  Procedural textures add a 30 mm studded rubber floor, a faint roller finish on
  the walls, printed paper leg labels and contact shading under the shelves, the
  worktop and the joint strip so every board sits against the wall instead of
  floating. Neutral tone mapping and soft shadows keep the white room white.
- **A build sheet, not just a picture.** `B` (or `?sheet=1`) opens an A3 sheet
  generated from the same numbers: a plan at 1:30, a 1:20 elevation, every board
  drawn to scale with its pieces marked, a millimetre cut list nested onto
  merchant stock with the boards to buy and the real offcut, the clearance
  verdict and an assembly order — printable, or saved as a PDF from the print
  dialog.

| 3D                                                                     | Plan                                                                        |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| <img src="docs/screenshots/iso.jpg" alt="Dollhouse view" width="390">  | <img src="docs/screenshots/plan.jpg" alt="Plan view" width="390">           |
| **Entrance**                                                           | **Left wall**                                                               |
| <img src="docs/screenshots/entry.jpg" alt="Entrance view" width="390"> | <img src="docs/screenshots/left.jpg" alt="Left wall elevation" width="390"> |

### The showcase layer

The palette is the whole app in one searchable list — views, toggles,
deliverables, camera and reset — and the tour is the same four framed views with
a caption each, on a timer. Both hide the chrome so the room is the only thing
on screen.

- **Command palette.** `Ctrl/⌘ K`, `/`, `?` or the Commands button opens the
  list. Search matches labels and keywords; multi-word queries require every
  token, and actions whose label starts with the query rank first. Arrow keys,
  Home and End move the selection, Enter runs it, and Esc or the backdrop closes
  it. Labels follow live state — "Hide the dimensions" while dimensions are on —
  so a command always reads as the thing it is about to do.
- **Guided tour.** `T` or the play button in the panel head plays four
  captioned stops, one per framed view. It fades the panel and brand
  through CSS, advances on a timer, and stops on Esc, the Stop button, the last
  step or any pointer press on the model — taking the camera by hand is a vote
  against being driven.
- **Feedback and first-run feel.** Save PNG and Reset to the defaults confirm
  with a short polite toast; Share link reports `Link copied` or `Copy failed`
  on the button itself; resetting to defaults needs two clicks inside four
  seconds so a stray tap cannot discard measurements. On first load the camera
  opens slightly wide and settles into the framed view while the panel rises
  in, and all of it becomes an instant cut under `prefers-reduced-motion`.

![The command palette open over the 3D view](docs/screenshots/palette.jpg)

![The guided tour showing its first caption](docs/screenshots/tour.jpg)

## Quick start

```bash
# look at it: double-click index.html — one file, no server, no install
open index.html

# change it
npm install
npm run dev        # http://localhost:5173
npm run build      # typecheck → bundle → publish the root index.html
npm run check      # typecheck + lint + 87 unit tests
```

Requires Node 22.12+. Chrome is only needed for the Playwright suite.

## The idea

The whole model is one pure function. `Spec` is the only input; `Derived` is
every number any builder is allowed to use.

```
Spec (metres)
 └── derive(spec) → Derived          ← single source of truth
      ├── shell        floor, skirting, walls, opening, stepped ceiling, downlights
      ├── worktop      mitred L top, joint strip, chrome legs
      ├── shelves      left run + top run round the corner, on white brackets
      ├── contents     trug, crate, clear tubs, carton, floor clutter
      ├── door         architrave, lining, leaf, hinges, lever
      ├── socket       double socket
      ├── ladder       leaning, tied to the contents toggle
      ├── lighting     key, hemisphere, one point per ceiling band
      ├── dimensions   lines and callouts
      └── labels       DOM labels projected onto the canvas
```

Builders receive the derived model and a material set. They never invent a room
dimension and never read a slider — which is what makes the panel trustworthy:
the clearances it prints are computed from exactly the numbers the geometry was
built from.

### The room cannot be drawn in a state that does not work

A parametric model is only useful if it refuses the impossible. Input is
sanitised before it reaches `derive()`, so a hand-edited link or a dragged
slider cannot produce a plan that lies:

| Invariant                                            | Why                                           |
| ---------------------------------------------------- | --------------------------------------------- |
| walkway ≥ 45 cm                                      | a passage narrower than this is not a passage |
| worktop run ≥ 80 cm                                  | keeps the L usable                            |
| door fits the entrance wall, hinge clear of the pier | the leaf has to open                          |
| door top ≥ 12 cm below the ceiling                   | the head has to fit                           |
| shelves below `H − 25 cm` are dropped                | no boards drawn through a ceiling             |

Each clamp is reported where it happens — `300 → 260 cm · widest room in the
study is 260 cm` — rather than silently changing the room. The rules live in
`src/model/checks.ts` and `src/model/derive.ts`.

## What the panel reports

| Check             | Default    | Limit                       |
| ----------------- | ---------- | --------------------------- |
| Clear walkway     | 90 cm      | ≥ 75 cm                     |
| Door swing        | 6 cm clear | no overlap with the worktop |
| Knee space        | 300 cm     | ≥ 80 cm                     |
| Shelf headroom    | 42 cm      | ≥ 30 cm                     |
| Walkway at ladder | 60 cm      | ≥ 60 cm                     |

## Default layout

| Item          | Value                                                                |
| ------------- | -------------------------------------------------------------------- |
| Room          | 1.50 W × 3.30 L × 2.20 H m                                           |
| Worktop       | 0.90 high × 0.60 deep, L-shaped along the left and back walls        |
| Worktop start | 0.30 m from the entrance wall                                        |
| Shelves       | 2 boards at 1.32 / 1.68 m, 0.30 m deep; the top one wraps the corner |
| Door          | 0.78 × 2.02 m, hinged right, opening inward ~95°                     |
| Clear walkway | 0.90 m                                                               |
| Ladder        | 2.00 m folded, leaning on the blank right wall, base 0.30 m out      |

Every one of these is a default you can correct in the panel or the URL; the
model treats them as assumptions, not survey data.

The worktop is drawn as the white marble-effect laminate the built top has: a
cool white ground, jagged grey islands with cracked edges, a few wandering
fracture seams, sharp branches and a scatter of hairline cracks, scaled from
the reference close-ups. The two boards are mitred
45° over the corner under a brushed jointing strip with countersunk screws,
which is how the finished room joins them. The scene carries its own prefiltered
environment map — ceiling pools, white walls, dark floor — so metal reflects and
paint has a direction, and soft contact decals seat the shelves and top against
the wall.

## Using the view

The interface is one dark control panel on the left and a brand bar with a
source link and Commands trigger at the top right. The room itself is kept
clear — no persistent instruction overlay in the corner; shortcuts live in the
command palette. The panel reads from orientation to action:
the four-view switcher and the five-clearance verdict first, then the five
dimension sliders with numeric inputs, the four display toggles, a collapsible
design-details table and the action row — Build sheet, Reset view, Save PNG and
Share link. Its head carries Play tour, Fullscreen and Collapse buttons; below
720 px the panel spans the screen width at the top and is capped at 58% of the
viewport height, leaving the model usable above it. Everything is keyboard
reachable with visible focus rings, and the canvas itself is focusable.

The 3D view is a lit, interactive room — drag to orbit, scroll to zoom,
right-drag to pan, double-click to reset the camera. The three other views are
still the same live model, framed for a purpose:

| Button        | Shows                                                                              |
| ------------- | ---------------------------------------------------------------------------------- |
| **3D**        | Dollhouse view from the doorway: worktop left, back wall ahead, right wall ghosted |
| **Plan**      | Straight down — worktop band on the left, entrance at the bottom                   |
| **Entrance**  | Eye level in the doorway, where the ceiling and door read                          |
| **Left wall** | Elevation of the worktop wall — top, shelves, knee space                           |

Other controls: **Dimensions**, **Contents** (trug, crate, clear tubs, carton and
the ladder), **Cutaway**, **Ceiling**, **Build sheet**, **Save PNG**, **Share
link**, **Reset view**, and a two-click **Reset to the defaults**. The play
button in the panel head (or `T`) runs the guided tour; the Commands button
opens the palette. Saving and resetting confirm themselves with a short toast.

| Key                   | Action                                            |
| --------------------- | ------------------------------------------------- |
| `1` `2` `3` `4`       | 3D, Plan, Entrance, Left wall                     |
| `D` / `I` / `C` / `E` | Dimensions, Contents, Cutaway, Ceiling            |
| `R` / `S` / `L`       | Reset the camera / save a PNG / copy a share link |
| `B` / `Esc`           | Open the build sheet / close it                   |
| `Ctrl` `K` or `/`     | Open the command palette                          |
| `T` / `Esc`           | Start the guided tour / stop it                   |

Drag to orbit, scroll to zoom, right-drag to pan, and double-click the room to
reset the camera. The chevron in the panel head collapses the panel (remembered
across reloads) and its neighbour presents the room fullscreen. Shortcuts are
ignored while a field or menu has focus, and `prefers-reduced-motion` turns
camera moves into cuts — the boot reveal and tour hold both shorten too.

### Shareable state

The view and the five editable dimensions are written to the URL, so a layout
can be bookmarked or sent to someone:

```
index.html?view=plan
index.html?view=left&w=160&l=340&th=95&td=55
```

| Parameter       | Meaning                        | Unit |
| --------------- | ------------------------------ | ---- |
| `view`          | `iso`, `plan`, `entry`, `left` | —    |
| `w` / `l` / `h` | room width, length, height     | cm   |
| `th` / `td`     | worktop height, depth          | cm   |
| `sheet`         | `1` opens the build sheet      | —    |

**Share link** (or `L`) copies a URL built from the view and dimensions on screen
right now — not from the address bar, which is only rewritten on a debounce — and
says `Link copied` on the button. Over `file://` Chrome may refuse the clipboard
API, so the app falls back to the legacy copy command and, if that is refused too,
the button says `Copy failed` rather than pretending the link was copied.

State is also kept in `localStorage` (`cellar-storage:v2`) and sanitised on load:
the walkway can never fall below 45 cm, the door always fits, and the worktop
always keeps at least 80 cm of run.

## Build sheet

Press `B`, click **Build sheet**, or open `index.html?sheet=1` for the A3
landscape sheet of whatever is on screen. Nothing on it is typed by hand — it is
rendered from the same `Derived` object as the 3D view.

![The A3 build sheet](docs/screenshots/sheet.jpg)

| Block          | What it gives you                                                                                   |
| -------------- | --------------------------------------------------------------------------------------------------- |
| 01 · Plan      | 1:30 plan with hatched walls, the door swing, the ladder footprint, the socket and chain dimensions |
| 02 · Elevation | 1:20 worktop-wall elevation: top, shelves, legs, knee space, heights and shelf spacing              |
| 03 · Model     | a small isometric render of the scene, so the sheet carries a picture as well as numbers            |
| Cutting layout | each board it has to buy, drawn to scale, with every piece in place and marked `A`–`D`              |
| Cut list       | every piece in millimetres with its mark, quantity, the boards it nests onto and the real offcut    |
| Clearances     | the panel's checks, printed in millimetres                                                          |
| Assembly       | the order the pieces go in, and the site notes                                                      |

One SVG user unit is one millimetre, so the drawings are true paper scale at
1:30 and 1:20, and the board layouts at 1:40–1:75 — a ruler held against the
printout measures the room. Print from the sheet (A3 landscape,
`@page size: A3`) or use the browser's "save as PDF"; `?sheet=1` makes that a
one-click link.

### The board order quotes stock you can buy

`BOARD_CATALOGUE` holds merchant sizes, not dimensions chosen to make the nesting
come out tidy: worktop blanks at 3.0 / 3.6 / 4.1 m and 620 mm deep (600 mm
carcass plus overhang), a 3050 × 900 breakfast bar for a deeper top, and sheet
goods at 2440 × 1220 (8 × 4 ft) or 3050 × 1220 (10 × 4 ft), which is how MDF is
pressed. `STOCK_SOURCE` in `src/model/takeoff.ts` records that basis, and the
sheet prints it under the cutting layout. Ranges move between merchants and
seasons, which is why the line ends with "check the supplier's list" — the
catalogue is the one place to change a size.

The mitred corner is why the worktop is two boards rather than one: a 4.1 m
blank cannot hold a 3.0 m run plus a 1.5 m return once each end carries a 45°
cut, so the sheet orders two 3.05 m blanks and one 3050 × 1220 sheet for the
three shelf pieces (two left runs and the top back run).

## Stack

| Layer     | Choice                              | Why                                                  |
| --------- | ----------------------------------- | ---------------------------------------------------- |
| Rendering | three.js 0.187 / WebGL2             | smallest useful API; runs on integrated GPUs         |
| Language  | TypeScript 6, strict                | geometry is coordinate soup; the compiler reviews it |
| Build     | Vite 8 + `vite-plugin-singlefile`   | dev server and HMR, one offline HTML out             |
| UI        | plain DOM + a 40-line store         | ten controls do not need a framework                 |
| Tests     | Vitest 5 + Playwright 1.65          | pure maths in Node, the built file in Chrome         |
| Lint      | ESLint 10 (type-aware) + Prettier 3 | catches real three.js mistakes                       |

The deliverable is generated: `vite build` emits `dist/index.html`,
`scripts/publish.mjs` copies it to the repository root and refuses to ship a
file that still references an external asset. The root `index.html` is ~696 kB
including three.js, the CSS and every canvas-drawn texture (no image files, no
fonts, no network). Never edit it by hand — edit `src/` and rebuild.

## Project layout

```
index.html              generated, self-contained deliverable
src/
  index.html            Vite entry (panel, labels, brand, palette, tour fallback)
  main.ts               boot, WebGL2 check, fatal-error message
  app.ts                renderer, camera, controls, views, shortcuts, persistence
  styles.css            panel, labels, brand, palette, tour, responsive rules
  types.ts              Spec, Derived, ViewState, LabelSpec
  config/               defaults + slider limits, per-view camera definitions
  core/                 store, math, seeded RNG, disposal, share URL
  model/                pure derive() + one builder per object
  model/takeoff.ts      cut list, board orders, assembly order
  model/packing.ts      nesting: pieces onto stock at a kerf, cheapest blank wins
  render/               textures, materials, room environment, lighting, DOM labels
  ui/panel.ts           panel bindings + verdict + spec table
  ui/palette.ts         command palette + the pure rankActions() search
  ui/tour.ts            the four-step guided tour controller
  ui/toast.ts           one polite toast, shared by save and reset
  ui/clipboard.ts       clipboard API with a legacy execCommand fallback
  ui/drawing.ts         scaled plan, elevation and board layouts as standalone SVG
  ui/sheet.ts           the printable A3 sheet overlay
tests/
  unit/                 Vitest: derive, take-off, drawing, camera framing, palette, store, RNG
  e2e/                  Playwright: the built file over file://
docs/                   architecture, decisions, model, roadmap, screenshots
.github/workflows/      CI gate + manual Visual baselines capture
scripts/publish.mjs     copies dist/index.html to the repository root
scripts/screenshots.mjs regenerates docs/screenshots from the built file
```

## Commands

| Command               | What it does                                             |
| --------------------- | -------------------------------------------------------- |
| `npm run dev`         | Vite 8 dev server with HMR                               |
| `npm run build`       | `tsc --noEmit`, Vite, then publish the root `index.html` |
| `npm run check`       | typecheck + lint + unit tests                            |
| `npm run test:e2e`    | Playwright against the built file (run `build` first)    |
| `npm run screenshots` | refresh the images in this README                        |
| `npm run format`      | Prettier                                                 |

CI runs `format:check`, `build`, `check` and `test:e2e` on every push to `main`
(`.github/workflows/ci.yml`), so the file Pages serves is the file the artefact
suite just opened. Among those e2e tests are four snapshot comparisons against
baselines rendered **on the runner** — they skip on any machine that has no
baseline for its platform, so a laptop GPU can never fail the gate. When a
comparison fails, the job uploads the expected, actual and diff images as the
`visual-diff` artifact.

Renderer or lighting changes alter those pixels, so after any such change
dispatch **Visual baselines** (`gh workflow run visual.yml` or Actions → Run
workflow): it re-renders the four views on `ubuntu-latest`, commits the refreshed
baselines with the workflow token, and the next push compares against them.
Documentation-only and UI-only changes that leave the four views untouched do
not need it.

Because CI's software renderer is slower than a desktop GPU, the workflow runs
two Playwright workers with a 60-second per-test budget instead of eight
workers; the same 21 tests and four visual comparisons run either way.

## Documentation

| Document                                       | Contents                                           |
| ---------------------------------------------- | -------------------------------------------------- |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | module map, coordinate system, data flow, testing  |
| [`docs/MODEL.md`](docs/MODEL.md)               | every dimension and how it is derived              |
| [`docs/DECISIONS.md`](docs/DECISIONS.md)       | ADRs: single file, WebGL2, state, textures, layout |
| [`docs/STRATEGY.md`](docs/STRATEGY.md)         | quality priorities and tool selection              |
| [`docs/ROADMAP.md`](docs/ROADMAP.md)           | shipped work and sequenced next steps              |

## Licence

MIT — see [`LICENSE`](LICENSE). Use it, change it, ship it; keep the copyright
notice with it.

## Scope

This is a measuring tool, not a survey or an archviz render. The room defaults
are assumptions, materials and contents are indicative, and the verdict is only
as good as the dimensions typed in. Use it to explore a layout,
then check the numbers on site.
