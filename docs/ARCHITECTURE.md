# Architecture

## 1. Shape of the app

```
Spec (metres)                     UI panel (DOM)
     │                                   │
     ▼                                   ▼
 derive(spec)  ──►  Derived        store (typed, subscribable)
     │                                   │
     ▼                                   ▼
 buildScene(derived)  ──►  parts   applyVisibility(parts, view)
     │                                   │
     ▼                                   ▼
 three.js scene  ◄──  App  ──►  renderer / camera / controls
```

The app is a thin shell. Geometry is built from data, never from DOM state.
The panel writes to the store; the store notifies the app; the app rebuilds or
re-applies visibility. No module owns a mutable singleton.

## 2. Module map

| Path                        | Responsibility                                                                                                    |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `src/index.html`            | Vite entry: canvas, labels host, panel markup, WebGL fallback                                                     |
| `src/main.ts`               | Boot, WebGL2 capability check, mount `App`, surface fatal errors                                                  |
| `src/app.ts`                | Renderer, scene, camera, controls, on-demand frame scheduler, view switching, export, shortcuts, URL/localStorage |
| `src/types.ts`              | `Spec`, `Derived`, `ViewId`, `ViewState`, `LabelSpec`                                                             |
| `src/config/defaults.ts`    | `DEFAULT_SPEC`, slider limits, storage key, `sanitizeUi`                                                          |
| `src/config/views.ts`       | Per-view visibility + camera descriptors                                                                          |
| `src/core/store.ts`         | ~40-line typed observable store                                                                                   |
| `src/core/share.ts`         | Pure URL builder for the view + dimensions behind the share link and address bar                                  |
| `src/core/math.ts`          | `clamp`, `cm`, `fitDistance`, `easeInOutCubic`                                                                    |
| `src/core/rng.ts`           | Seeded `mulberry32` + helpers                                                                                     |
| `src/core/dispose.ts`       | Recursive geometry disposal (materials/textures are owned by the app)                                             |
| `src/model/derive.ts`       | **Pure** `derive(spec): Derived` — every number the builders use                                                  |
| `src/model/shell.ts`        | Floor, skirting, walls, entrance opening, corridor panels, stepped ceiling bands, wall boxing, spots              |
| `src/model/door.ts`         | Frame, leaf, panels, lever, hinges                                                                                |
| `src/model/worktop.ts`      | Mitred L top, jointing strip, chrome legs with black feet                                                         |
| `src/model/shelves.ts`      | Two left-wall shelves (the top one wrapping onto the back wall), on white diagonal brackets                       |
| `src/model/socket.ts`       | Double socket on the back wall                                                                                    |
| `src/model/ladder.ts`       | The ladder, leaning on the blank right wall                                                                       |
| `src/model/contents.ts`     | Trug, crate, clear storage tubs, carton, tarpaulin, hose, cable reel                                              |
| `src/model/dimensions.ts`   | Dimension lines + label descriptors                                                                               |
| `src/model/build.ts`        | Assembles all parts into `root` and returns named handles                                                         |
| `src/model/takeoff.ts`      | Millimetre cut list, board orders, assembly order, site notes                                                     |
| `src/model/packing.ts`      | Nesting: pieces onto stock at a kerf, cheapest blank that holds them, real offcut                                 |
| `src/render/textures.ts`    | Seeded canvas textures (studded floor, socket, marble laminate, wall, leg label, contact decals)                  |
| `src/render/environment.ts` | Procedural room equirect prefiltered with PMREM, used as `scene.environment`                                      |
| `src/render/materials.ts`   | PBR material library + crate cache                                                                                |
| `src/render/lighting.ts`    | Hemisphere + key + three ceiling points                                                                           |
| `src/render/labels.ts`      | Projects `LabelSpec`s to DOM when a frame is drawn                                                                |
| `src/ui/panel.ts`           | Binds controls, renders the spec table and verdict                                                                |
| `src/ui/palette.ts`         | Command palette: pure `rankActions()` search plus focus, selection and rendering                                  |
| `src/ui/tour.ts`            | Guided tour: four framed views, captions, auto-advance, stop on Esc/button/pointer                                |
| `src/ui/toast.ts`           | One polite status toast, shared by save and reset                                                                 |
| `src/ui/clipboard.ts`       | Clipboard API with a selection fallback for `file://`, reporting success honestly                                 |
| `src/ui/drawing.ts`         | Scaled plan, elevation and board cutting layouts as standalone SVG, one user unit per millimetre                  |
| `src/ui/sheet.ts`           | Printable A3 sheet overlay: render, fit to viewport, focus trap, print                                            |
| `src/styles.css`            | Panel, labels, hint, brand, palette, toast, tour, responsive and motion rules                                     |
| `scripts/publish.mjs`       | Copies `dist/index.html` to the root deliverable and checks it is self-contained                                  |
| `tests/unit/**`             | Vitest specs for `derive`, take-off, drawing scales, palette search, camera framing, store                        |
| `tests/e2e/**`              | Playwright specs against the built file over `file://`                                                            |

The entrance view is the only one that stands outside the room, so `app.ts`
shows the corridor panels (two wall extensions either side of the doorway) for
that view alone; every other view hides them.

Builders take `(ctx)` and return `THREE.Object3D`; they never read the store or
the camera. `build.ts` is the only place that knows the whole graph.

Rendering is on demand (`app.ts`). A state change, resize, `controls` change or
camera tween calls `scheduleFrame()`, which queues one `requestAnimationFrame`
and draws a single frame. `OrbitControls` emits `change` while damping inertia
moves the camera, and a tween re-queues itself until it finishes, so motion
stays smooth without a permanent loop. The renderer never runs at 60 Hz on an
idle room, which also keeps the main thread free on software WebGL.

## 3. Coordinate system (read this before editing geometry)

Units are **metres**, Y is up.

| Axis | Range   | Meaning                                                              |
| ---- | ------- | -------------------------------------------------------------------- |
| `x`  | `0 … W` | `x = 0` is the **blank right wall**; `x = W` is the **worktop wall** |
| `y`  | `0 … H` | floor to ceiling                                                     |
| `z`  | `0 … L` | `z = 0` is the entrance wall; `z = L` is the back wall               |

Standing in the doorway looking in (+z), **+x points to your left**, so the
worktop wall at `x = W` appears on the left of the screen and the blank wall at
`x = 0` on the right. This is the single most confusing thing in the codebase;
it is deliberate and matches the layout the model is built from.

## 4. The derived model

`derive(spec)` is pure and total. It returns, among others:

- `walkway = width - worktopDepth`
- `kneeSpaceLength = length - worktopStart`
- worktop runs: left `z ∈ [worktopStart, L]`, back `x ∈ [0, W]`, both to the
  corner; each board carries a 45° mitre so the two do not overlap
- shelf runs: left `z ∈ [0.35, L]`, back `x ∈ [0.05, W]`, mitred over the same
  corner; the front edges stop one depth short
- shelf heights filtered by `height - 0.25`
- door opening: hinge at `x = 0.06` (against the blank wall), latch at
  `x = 0.06 + doorWidth`, swing `+95°` inward
- ladder clearance beside the leaning ladder

Builders consume `Derived` only. If a number is not in `Derived`, it is a
constant of the object (e.g. a 38 mm worktop), not a room dimension.

## 5. Views

A view is data:

```ts
{ cutaway, rightWall: 'ghost' | 'solid' | 'hidden', ceiling, rotate, camera }
```

`applyVisibility(parts, view)` is idempotent. `camera` is produced by pure
helpers (`fitDistance`, `frameFrom`) so the framing can be unit-tested.

## 6. The UI layer

Three small widgets share one rule: state lives in the store or in the URL, and
each widget only owns its own DOM.

- **Palette** (`ui/palette.ts`). `app.ts` supplies `paletteActions()`, a fresh
  list built from the live store on every open — which is how a label can read
  "Hide the dimensions" while the toggles are off. `rankActions()` is pure and
  unit-tested; the widget handles focus, `aria-selected`, arrow/Home/End/Enter
  navigation, backdrop close and the trigger's `aria-expanded`. It is modal in
  practice: `Ctrl/⌘ K`, `/` and `?` open it from anywhere, including a field.
- **Tour** (`ui/tour.ts`). A list of `{ view, caption }` steps; each step calls
  `setView(view, true)` and holds for 5.4 s. It sets `body.touring` so the panel,
  hint and brand fade out through CSS rather than being removed from the DOM.
  Stops on `Esc`, the Stop button, the last step, or a `pointerdown` on the
  canvas — the last one matters because taking the camera by hand is a vote
  against being driven.
- **Toast** (`ui/toast.ts`). One polite live region, 3 s; save and reset report
  through it so no action is silent. The palette's share command reuses the
  panel's own button state instead, so `Link copied` still appears where the
  user's eyes already are.

Presets were removed from the surface after the reference close-ups landed: the
study is one room, and a menu of invented layouts competed with the accuracy
work. `?preset=` links are ignored and unknown parameters simply do nothing.

## 7. Build & publish

```
npm run dev      # Vite dev server, HMR, http://localhost:5173
npm run build    # tsc --noEmit → vite build → scripts/publish.mjs
npm run check    # typecheck + lint + unit tests
npm run test:e2e # Playwright against file:///…/index.html (build first)
```

`vite build` emits one self-contained `dist/index.html`; `publish.mjs` copies it
to the repository root, which is the double-click deliverable, and fails if the
file still references an external script or stylesheet. The root file is
generated — never edit it by hand.

`.github/workflows/ci.yml` runs `format:check` and then those three commands on
every push to `main`, in order, so a push is verified by the same gates you run
locally and Pages publishes a file that has just been opened in a browser.

## 8. Testing strategy

| Layer           | Tool                       | What it proves                                                                                                    |
| --------------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Pure maths      | Vitest                     | `derive`, `fitDistance`, `clamp`, seeded RNG determinism                                                          |
| Build sheet     | Vitest                     | Cut list sizes/quantities/marks/waste, longest piece, drawing and board-layout scale, SVG well-formedness         |
| Palette search  | Vitest                     | Label/keyword matching, all-token requirement, start-of-label ranking, group order preserved on an empty query    |
| Store           | Vitest                     | subscribe/unsubscribe, immutable patches                                                                          |
| Artefact        | Playwright (system Chrome) | The built file opens over `file://`, renders a canvas, switches views, updates the spec, raises no console errors |
| Sheet           | Playwright (system Chrome) | `B` / `?sheet=1` open it, the take-off renders, `Escape` closes, print layout is A3 landscape                     |
| Showcase        | Playwright (system Chrome) | Palette opens/filters/runs/closes, reset confirms in two clicks, tour advances and stops                          |
| Visual (opt-in) | Playwright screenshots     | `VISUAL=1 npm run test:e2e` writes per-view PNGs for eyeballing                                                   |
| Visual gate     | Playwright snapshots       | The four views against runner-rendered baselines; skips on any platform without one                               |

There is no golden-image gate by default: the scene is still being designed, and
churny snapshots would slow that down. When the layout freezes, promote the
opt-in screenshots to committed baselines.

## 9. Failure modes handled

- No WebGL2 → readable message instead of a black canvas.
- Context lost → renderer restores on `webglcontextrestored`; the scene is
  rebuilt once.
- Corrupt `localStorage` / URL params → sanitised through `clampSpec`.
- An idle room draws no frames; a hidden tab queues no callbacks at all.
- Reduced motion → camera cuts instead of tweening.
