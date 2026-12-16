# Decision log

Short ADRs. Each records the context, the choice and what it costs. Newest last.

---

## ADR-001 — Deliver one self-contained HTML file

**Context.** The room model must open by double-clicking `index.html`, on a
machine with no server and possibly no network.

**Decision.** Build with Vite and inline all JS/CSS through
`vite-plugin-singlefile`. `npm run build` writes `dist/index.html` and copies it
to the repo root.

**Consequences.** No CDN, no dynamic `import()`, no external fonts or workers.
The bundle grows by the size of three.js (~500 kB minified), which is acceptable
for a local tool. Hash-based routing only (no History API over `file://`).

---

## ADR-002 — three.js on WebGL2, not WebGPU

**Context.** three.js 0.187 ships a capable `WebGPURenderer`. The scene is small
and must run everywhere, including `file://`.

**Decision.** Use `WebGLRenderer` with WebGL2. Treat WebGPU as a future
progressive enhancement, not the baseline.

**Consequences.** Universal support and one renderer path. We give up compute
shaders and some node-based effects for now. `PCFShadowMap` is the supported
soft-shadow type in r187 (`PCFSoftShadowMap` is deprecated).

---

## ADR-003 — Vanilla TypeScript, no UI framework

**Context.** The UI is a fixed panel: four view buttons, four toggles, five
sliders, a spec table and two actions.

**Decision.** Plain DOM plus a typed observable store. No React, Vue, Svelte,
r3f or Threlte.

**Consequences.** ~40 lines of state plumbing instead of a framework runtime.
Slightly more manual DOM code in `panel.ts`; acceptable at this size.

---

## ADR-004 — Procedural geometry and seeded canvas textures

**Context.** The model is boxes, cylinders and capsules. The floor and oak
worktop are simple procedural patterns.

**Decision.** Build geometry in code; draw textures on `<canvas>` with a seeded
PRNG (`mulberry32`). No glTF, no image files, no texture downloads.

**Consequences.** Tiny, offline, deterministic output. When real furniture or a
scanned floor is needed, add a glTF pipeline (GLB + Draco/meshopt + KTX2) rather
than switching the whole architecture.

---

## ADR-005 — Pure `derive(spec)` is the single source of truth

**Context.** The old code mixed slider values, magic numbers and geometry in one
file. Changing the worktop depth silently changed the walkway label.

**Decision.** `Spec` holds user-editable dimensions. `derive(spec)` returns every
derived number. Builders may not compute room dimensions themselves.

**Consequences.** The numbers can be unit-tested without a browser, and the
panel reads the same derived values as the geometry.

---

## ADR-006 — TypeScript 6.0, not 7.0

**Context.** TypeScript 7.0 (native compiler) is the current `latest`, but
`typescript-eslint` 8.74 declares `typescript >=4.8.4 <6.1.0`.

**Decision.** Pin TypeScript 6.0.3. Use `tsc --noEmit` for checking; Vite strips
types at build time.

**Consequences.** Full type-aware linting today. Revisit the pin when
typescript-eslint widens its peer range.

---

## ADR-007 — ESLint + Prettier over Biome

**Context.** Biome is fast and handles lint + format in one tool. The codebase
leans on three.js types, where `any` leaks are a real risk.

**Decision.** ESLint 10 flat config with typescript-eslint's type-checked rules,
plus Prettier and `eslint-config-prettier`.

**Consequences.** Two tools and a slower lint run, in exchange for rules such as
`no-floating-promises`, `no-unnecessary-condition` and `no-unsafe-*` that catch
actual bugs.

---

## ADR-008 — Vitest for logic, Playwright for the artefact

**Context.** Geometry maths and the built HTML fail in different ways.

**Decision.** Vitest (node environment) tests pure modules. Playwright opens the
**built** `index.html` over `file://` with the installed Chrome
(`channel: 'chrome'`), so no browser download is required.

**Consequences.** The e2e test covers exactly what the user double-clicks.
Visual snapshots are opt-in (`VISUAL=1`) until the design settles.

---

## ADR-009 — Deterministic textures

**Context.** `Math.random()` in the floor and oak textures made every load (and
every screenshot) slightly different, which breaks visual comparison.

**Decision.** Seed all procedural noise. The seed lives in the texture module and
is part of the rendered identity.

**Consequences.** Identical pixels for identical inputs; visual regression is
possible later.

---

## ADR-010 — x = 0 is the blank wall, x = W is the worktop wall

**Context.** The layout is drawn from the doorway, with the worktop on the left.
three.js is right-handed with +x to the right of a +z-facing camera.

**Decision.** Put the worktop at `x = W` and the blank wall at `x = 0`, and
document that +x points to the viewer's left when looking in from the doorway.

**Consequences.** The plan and the model agree visually. Every new builder must
respect this convention; it is stated at the top of `derive.ts` and in
[ARCHITECTURE.md](./ARCHITECTURE.md).

---

## ADR-011 — Keep the door inward, hinged on the right

**Context.** The door leaf stands open inside the room against the blank right
wall. Earlier iterations had it opening outward.

**Decision.** Hinge at `x = 0.06` (next to the blank wall), swing inward ~95°, so
the leaf parks along the right wall. One satin-chrome lever on the room-facing
side at 1.02 m, three butt hinges.

**Consequences.** The doorway view shows the worktop unobstructed; the leaf
consumes part of the right-hand walkway, which the spec table reports.

---

## ADR-012 - State lives in the URL and localStorage, sanitised on load

**Context.** The panel has five dimensions, four toggles and a view. Reloading
lost everything, and there was no way to send a layout to
someone. Over `file://` there is no server and some browsers forbid
`history.replaceState`.

**Decision.** Write the view and five dimensions to the query string
(dimensions in centimetres) and to `localStorage` under
`cellar-storage:v2`. URL values win over stored values. Both are wrapped in
`try`/`catch`, and everything passes through `sanitizeSpec` / `sanitizeUi`
before it reaches the store.

**Consequences.** `index.html?view=plan&w=160&td=55` is a shareable layout on
`http(s)` and still loads on `file://`. Where URL writing is blocked, the app
keeps working and simply does not update the address bar. A corrupt payload
cannot produce an impossible room.

---

## ADR-013 — The build sheet is generated from `derive()`, not drawn

**Context.** A study that ends in a render is a picture. The same numbers can
also produce the paperwork someone would actually build from, and that paperwork
is the difference between a demo and a proposal.

**Decision.** `src/model/takeoff.ts` turns `Derived` into a millimetre cut list,
board areas and an assembly order; `src/ui/drawing.ts` renders a plan and a
worktop-wall elevation where one SVG user unit is one millimetre; `src/ui/sheet.ts`
composes both into an A3 landscape overlay opened with `B` or `?sheet=1` and
printed with `window.print()`.

**Consequences.** Nothing on the sheet can disagree with the model, because
nothing on it is typed by hand. `buildChecks(d, 'mm')` lets the sheet print
millimetres while the panel stays in centimetres. The sheet is modal, so the
other shortcuts wait behind it, and `@page { size: A3 landscape }` makes the
print match the screen. Cost: the drawing code is a second renderer to maintain,
and its type sizes are set in px because user units are millimetres here.

---

## ADR-014 — The entrance view gets a corridor, nothing else does

**Context.** The entrance camera stands outside the room, in front of the door.
With nothing beyond the blank-wall corner, the right edge of the frame showed
the empty page behind the scene — a dark strip that read as a rendering fault in
the flagship screenshot.

**Decision.** `shell.ts` adds two corridor panels that continue the entrance
wall's plane 1.2 m outward, and `app.ts` shows them only when the entrance view
is active and the cutaway is off. The room itself is untouched.

**Consequences.** The doorway now reads as standing in a corridor, and no view
outside the model leaks in. The plan and elevation views never see the panels,
so the drawings still describe the room exactly. Cost: one more part in the
scene graph whose visibility is view-dependent, which is why it is named in
`SceneParts` and stated here.

---

## ADR-015 — Visual baselines are rendered by the CI runner

**Context.** A screenshot gate is only useful if it fails for code changes, not
for the machine it runs on. WebGL output depends on the GPU and driver, and
GitHub's runner rasterises through software, so a baseline captured on a laptop
can never match it.

**Decision.** `tests/e2e/visual.spec.ts` compares the four views against
baselines committed with Playwright's platform suffix. They are generated by
[`visual.yml`](../.github/workflows/visual.yml), which renders on
`ubuntu-latest`, uploads the PNGs and commits them back. The spec skips when no
baseline exists for the current platform, so a developer run stays green and a
missing baseline is never a failure.

**Consequences.** The gate compares like with like, and refreshing a baseline is
one manual workflow run rather than a local capture nobody can reproduce. A
failure uploads the expected, actual and diff images as the `visual-diff`
artifact, so the pixel count is never the only evidence.
Tolerance is `threshold: 0.05` plus `maxDiffPixelRatio: 0.001`, with animations
disabled and reduced motion forced. Both numbers had to be tightened after a
repaint of the whole worktop passed the gate: at the default per-pixel threshold
of 0.2 a tan-to-cream shift is not a difference at all, and 2% of pixels left
room to hide the rest. Measured on the runner, that change is 16,738 pixels
(1.3%), which the current settings fail.

The runner renders the same input identically, so the only noise is driver-level
antialiasing; a tenth of a percent of strict pixels covers it without letting a
finish through.
The render loop is stopped before each capture: Playwright waits for two
identical frames, and damping never provides them on a software renderer.
Cost: the local `npm run test:e2e` does not check pixels; only CI does, and a
baseline commit pushed by the workflow's own token does not re-trigger CI, so
the comparison is proved by the next ordinary push to `main`.

---

## ADR-016 — The worktop is oak under a white marble pattern

**Context.** The top was rendered as plain oak, but the real one is wood with a
white marble-patterned finish over it. Painting it as solid white stone fixed
the colour and lost the board: it stopped reading as timber.

**Decision.** `drawWorktop()` paints the oak first — ground, 120 grain lines,
knots — then lays the pattern over it: soft white fields, three broad drifts and
nine branching white veins with haloes. The plan and elevation hatch the worktop
warm, because the board underneath is wood.

**Consequences.** The grain stays visible through the veining, so the top reads
as the real finish rather than a slab. When the photographed pattern arrives it
replaces the second half of `drawWorktop()`; the oak base, the texture keys
(`worktopAlong`, `worktopAcross`) and the material wiring stay put.

---

## ADR-017 — Nest the cut list instead of allowing 10% for waste

**Context.** The sheet ordered `finished area × 1.1`. That is a guess in both
directions: a small job over-orders a whole sheet it barely touches, and a 3 m
run cannot be bought from a 3.05 m blank at all, however much allowance is
added. The assumption also hid the real question a builder asks — how many
boards do I buy, and what do I get out of each.

**Decision.** `src/model/packing.ts` places the real rectangles on real stock at
a 4 mm kerf, refusing rotation because grain runs along the board. `takeoff.ts`
tries a short catalogue per material and keeps the blank with the least board
area; when no catalogue size holds a piece, the blank is cut to length and the
sheet says so. The cut list quotes boards (`1 × 4100 × 620 × 38`), the offcut
percentage and the area actually ordered.

**Consequences.** The default room orders 6.26 m² across three boards with a 32%
offcut on the widths this ADR first used, against 4.66 m² with 10% assumed; the
number went up because the old one was fiction, not because anything got worse.
Tests assert the two properties that matter — no piece is longer than the board
it is cut from, and the pieces never add up to more board than was bought — and
they run over the same spec sweep as the rest of the model. A small job still
has to buy a whole sheet, so the sheet calls the leftover stock rather than
pretending it is waste. ADR-018 corrects the two convenient widths in the first
catalogue and draws the layout; the same room then orders 9.98 m² at 58%.

---

## ADR-018 — Draw the boards, and quote only merchant stock

**Context.** The nesting quoted boards, but the sheet only listed their sizes,
so a builder could not see where the pieces sat or check the layout against the
grain. Two catalogue entries were also convenient rather than purchasable: 610
is not a sheet width, and no merchant sells a 4100 × 900 worktop blank. A board
order that cannot be placed is a worse error than a wrong offcut percentage.

**Decision.** `BOARD_CATALOGUE` holds merchant sizes only — worktop blanks at
3050 / 3600 / 4100 × 620 and a 3050 × 900 breakfast bar, sheet goods at 2440 ×
1220 and 3050 × 1220 — and `STOCK_SOURCE` records the basis, which the sheet
prints under the cutting layout. Every piece carries the cut-list mark it is
built from, and `boardSvg()` draws each board to scale with the pieces in place,
the offcut hatched and a leader from any strip too narrow to label. The render
moved into the views row and the plan dropped to 1:30 so the sheet still fits A3
at both ends of the spec range.

**Consequences.** The default room orders 9.98 m² across three boards with a 58%
offcut, up from 6.26 m² and 32%: the extra is the other half of each 1220 mm
sheet, which the old figures had quietly assumed away. The nesting now earns its
keep on the two shelves, which share one sheet instead of taking a board each. A
deep, long top becomes a made-to-length blank and the sheet says so rather than
naming a size nobody stocks. Cost: the plan is smaller, the cut list gains a
Mark column, and `boardSvg()` has to be kept true at every scale the sweep
reaches.

---

## ADR-019 — Reconcile the model with the finished room

**Context.** The room has been built, photographed and filmed. Read against those
photographs, the model had drifted from the thing in five visible ways: the
shelves ran along the left wall only, the top was joined square at the corner,
the legs were dark square posts, the brackets were dark, and a 70 mm apron hung
under the front edges. The finished room has white shelves that wrap both walls,
a 45° mitre under a metal jointing strip, chrome legs on black feet, white
diagonal brackets and open knee space. Its back wall carries one double socket,
not a socket and a switch.

**Decision.** Build both boards from their real outlines. `slab()` in
`helpers.ts` extrudes a plan outline to a thickness and normalises the cap UVs,
so `worktop.ts` and `shelves.ts` can mitre the boards instead of overlapping
boxes. `Derived` gains a second shelf run (`backStart`, `backLength`,
`bracketXs`); `takeoff.ts` drops the apron items and splits the shelf into a long
run (C) and a back run (D) at every level. The legs are 40 mm satin chrome with
black feet, the brackets are painted white with a diagonal strut, the socket is a
single plate, and `drawWorktop()` paints white marble laminate with grey
branching veins instead of oak under a white pattern.

**Consequences.** The default order falls from 9.98 m² at 58% offcut to 7.50 m²
at 29%: 2 × 3050 × 620 worktop plus 1 × 3050 × 1220 shelf. It is still three
boards, but the worktop is now two blanks rather than one 4.1 m one, because a
1.5 m mitred return does not fit beside a 3.0 m run on a 4.1 m blank — the old
single-blank figure relied on a square joint that overhangs the corner. This
supersedes ADR-016 (the top is printed laminate, with no oak under the pattern)
and the board figures in ADR-018. Cost: two render passes' worth of new material
keys (`bracket`, `chromeSatin`), and the shelf geometry is a shape rather than a
box, so the spec sweep has to keep proving it at every room size.

---

## ADR-020 — Second pass against the photographs

**Context.** A closer read of the same eleven stills, at full resolution, found
five things the first pass had guessed wrong. The back wall carries **one**
shelf, the top one; the lower board stops square at the corner, leaving the wall
above the socket clear. A 100 mm painted **skirting** runs along the three walls
and was missing entirely. The legs are **flat oval** chrome with a paper label
and a black foot, not round posts. The laminate's veining is much **finer** than
a dozen broad strokes. And the room's contents include the big orange **trug**, a
yellow crate beside it and a three-high stack of Really Useful boxes under the
bench, all of which the model lacked. The page also shipped with no favicon: the
head still disabled one with `href="data:,"`.

**Decision.** `shelves.ts` draws a back run on the top level only and cuts the
lower left board square; `takeoff.ts` orders one back board instead of one per
level. `shell.ts` adds 100 × 12 mm painted skirting. The legs become a 48 × 26 mm
oval chrome section with a label and an oval black foot. `drawWorktop()` paints
22 fine veins per 1.5 m plus hairline crackle, and the contents gain the trug,
the yellow crate and the stacked boxes. The favicon is a 32 px SVG data URI of
the mitred plan, so it stays inside the single file and works over `file://`.

**Consequences.** The shelf cut list is three pieces (C × 2, D × 1) and the board
order is the same three boards, but the default offcut rises from 29% to 35% (the
shelf board is 41%): the back run only needs one board. Bracket count drops from
12 to 10. The file grows about 2 kB and the four visual baselines had to be
re-rendered. This corrects ADR-019's claim that both shelves wrap the corner.

---

## ADR-021 — Contents are only what the photographs show

**Context.** Earlier passes dressed the room to make it feel used: a stool in the
knee space, a toolbox on the top, a clothes airer against the blank wall, a mop
beside it, three builders' buckets with a wringer basket, and five tubs on the
two shelves. None of them is in the finished room's photographs. Those show the
orange trug and the yellow crate on the bench, a three-high stack of clear Really
Useful boxes under it just inside the door, a row of 80-litre boxes beyond them,
the LawnMaster carton on the top back shelf, and the folding ladder on the right
wall. Everything else in the room is bare: the shelves hold nothing but the
carton and the floor holds nothing but boxes.

**Decision.** Remove the airer, mop, buckets and wringer, stool, toolbox and the
five shelf tubs, along with the six materials only they used (`steel`, `wood`,
`blue`, `green`, `red`, `cloth`, `brass`). Put the three-high stack where the
photographs have it — under the bench just inside the door — with the 80-litre
boxes running on from it, and stand the trug and crate on the left run short of
the mitre instead of on the back return. The `rightWallItems` group existed only
to hide the airer and mop from the left elevation, so it goes too.

**Consequences.** The scene is lighter and no longer claims storage the room does
not have. Contents remain visual only: no dimension, take-off or sheet figure
depends on them, so the numbers are untouched. The left elevation loses its
conditional hiding, and the four visual baselines were re-rendered. Anything the
photographs do show on the floor (the blue tarpaulin, hose and cable reel) is
still unmodelled; it would be its own pass.

---

## ADR-022 — The knee space keeps what the photographs put there

**Context.** After ADR-021 stripped the model back to the photographed contents,
one photographed heap was still missing: the finished room's knee space holds a
folded blue tarpaulin, a coiled green hose and an orange cable reel, piled under
the return by the corner. The model's knee space was empty floor.

**Decision.** Build the three items as their own props in `contents.ts`: the
tarpaulin as two or three wavy, double-sided cloth sheets with a corner left
draped, the hose as a tube swept along a Catmull-Rom coil with its end run out
across the floor, and the reel as two orange cheeks on a dark drum standing on
its rim and leaning on the tarp, with its lead trailing across the floor. Two
matte materials (`tarp`, `hose`) join the library; everything else reuses what is
already there.

**Consequences.** The heap sits inside the knee-space footprint and clear of the
90 cm walkway, so no clearance, dimension or take-off number changes — it is
visual only, like the rest of the contents. The file grows ~3 kB and the four
visual baselines were re-rendered.

---

## ADR-023 — Light the room with its own surfaces, and drop presets

**Context.** Next to the new close-up photographs the render still looked like a
CAD preview: a flat grey background in every reflection, matte white boards with
no sheen, chalky marble, and saturated ACES colour that pushed the white walls
warm. Chrome legs, the satin lever and the brass bracket screws had almost
nothing to reflect. Separately, the preset picker added in the showcase round
was being maintained through the same UI, URL and test surface as the room
itself, yet the study is a single measured room, not a catalogue of invented
layouts.

**Decision.** Add `src/render/environment.ts`: a procedural equirectangular room
(white ceiling with three downlight pools, white walls, dark studded floor)
prefiltered with `PMREMGenerator` and assigned to `scene.environment`, so every
PBR material reflects the room it stands in. Switch the renderer to Neutral
tone mapping. Rewrite the procedural texture set around the photographs: marble
at 2048 px with value-noise mottling, jagged grey islands whose cracked
contours break into gaps, a few wandering lengthwise and steeper crossing
fractures, short stray seams and hairline crackle instead of parallel veins; a
neutral-grey 30 mm studded rubber floor; a faint roller wall texture; printed
paper leg labels; contact-shadow decals under shelves and worktop. Give the materials matching roughness/metalness values (polished
laminate, bright chrome, satin chrome, brass, painted brackets) and add small
detail geometry: bracket wall plates, brass screws, the countersunk joint strip,
the leg collar and black foot. Remove presets from the panel, palette, URL
handling, defaults and tests; the share link now carries only view and
dimensions.

**Consequences.** The room still bundles to one offline `index.html`, but the
renderer produces different pixels, so the four visual baselines must be
re-rendered through the Visual baselines workflow before pushing. Boot spends
extra time building the environment and marble textures once at startup.
`src/config/defaults.ts` no longer exports any preset data and `?preset=` links
are ignored. The palette, tour, toasts and first-load motion remain as the
showcase layer.

---

## ADR-024 — Render on demand instead of in a permanent loop

**Context.** The renderer drove `renderer.setAnimationLoop(loop)`, redrawing
every animation frame whether or not anything had changed. That is wasteful on
a laptop GPU and fatal on software WebGL: a single frame of the heavier
environment, shadows and textures costs hundreds of milliseconds, so the loop
kept the main thread busy almost continuously. Playwright actions stalled for
tens of seconds, and transient UI (the 2.2 s Share confirmation, the 4 s reset
window, the 3 s toast) could expire before a poll ever reached the page.
CI failed on a different flaky test each run even after cutting workers.

**Decision.** Keep state and camera changes as the source of truth, and paint
from a single scheduler in `app.ts`: `scheduleFrame()` coalesces requests into
one `requestAnimationFrame`, and `drawFrame()` steps any tween, updates
controls, renders, projects labels and increments a frame counter. Requests
come from store changes, resizes, camera moves, `controls` `change` events
(which OrbitControls emits during drag, wheel, pan and each damping step until
inertia settles) and active tweens. Boot paints one synchronous frame before
exposing the app. Removed the permanent loop; context loss cancels a pending
frame and restore re-queues one.

**Consequences.** An idle room draws nothing. Motion remains smooth because
every damping step or tween queues the next frame, and tests can wait for a
real rendered frame through `window.__cellar.frames()` rather than guessing
with timeouts. Pixel output is unchanged, so the refreshed baselines stay
valid. The e2e suite dropped from multi-minute timeouts to ~26 s locally, and
Share tests observe transient feedback through a `MutationObserver` rather
than racing the revert. CI keeps two workers and a 60 s per-test budget as a
safety margin for the GitHub runner's slower software renderer.
