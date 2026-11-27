# Strategy — how this project is built and why

This document is the "thinking" layer: what the project is, which qualities matter
most, and which tools earn their place. The implementation lives in
[ARCHITECTURE.md](./ARCHITECTURE.md); the record of individual choices is in
[DECISIONS.md](./DECISIONS.md).

## 1. What we are actually building

A **parametric, offline 3D spec model** of one small room — not a game, not a
shoppable product configurator, and not a photoreal archviz piece.

The model has to answer questions a tape measure answers:

- Does the 90 cm worktop fit with a 90 cm walkway?
- Where does the door leaf sit when it is open?
- How much walkway is left beside the stored ladder?
- What is the knee space under the L?

Everything else — lighting, materials, camera moves — exists to make those
answers legible. That framing decides most of the stack.

## 2. Hard constraints

| Constraint                                              | Consequence                                                                     |
| ------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Double-click `index.html`, works offline from `file://` | One self-contained HTML file; no remote fonts, CDNs, workers or dynamic imports |
| Room dimensions are the product                         | Units in metres, one source of truth, pure derived geometry, tests              |
| Runs on an ordinary laptop / integrated GPU             | WebGL2, capped pixel ratio, no heavy post-processing by default                 |
| One developer, occasional visits                        | Boring, well-documented, low-ceremony tooling                                   |
| Every dimension is an assumption                        | Defaults are labelled, editable, and reported when clamped                      |

## 3. Quality attributes, in priority order

1. **Correctness** — geometry, units and derived clearances must be right and
   testable. A beautiful scene with a wrong walkway is worthless.
2. **Clarity** — a newcomer should find "where is the door hinged?" in seconds.
   The old 760-line monolith failed this.
3. **Reproducibility** — same input, same pixels. Seeded textures, pinned
   versions, committed lockfile.
4. **Performance** — 60 fps, < 1 MB deliverable, no per-frame allocations.
5. **Accessibility & UX** — keyboard, reduced motion, readable labels, mobile.
6. **Extensibility** — new item or view is a module, not a surgery.

## 4. Tool selection (versions checked on npm, 2026-11-27)

### Rendering — **three.js 0.187 + WebGL2**

| Option                       | Verdict                                                                                                                                                   |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **three.js / WebGLRenderer** | **Chosen.** Smallest useful API, huge ecosystem, WebGL2 everywhere, easy single-file bundling.                                                            |
| three.js / WebGPURenderer    | Deferred. Great on Chrome, but support still varies by browser/OS and the fallback path is a second renderer to maintain. Roadmap item, not a foundation. |
| Babylon.js                   | Rejected. Excellent engine, but a full game-engine surface we do not need.                                                                                |
| PlayCanvas                   | Rejected. Editor-centric workflow; our scene is code-generated.                                                                                           |
| `<model-viewer>`             | Rejected. Designed for authored glTF, not parametric geometry.                                                                                            |
| react-three-fiber / Threlte  | Rejected. Adds a framework and ~100 kB+ to a 15-mesh scene whose UI is plain DOM.                                                                         |

### Build — **Vite 8 (Rolldown) + `vite-plugin-singlefile`**

Vite 8 is the current stable line and uses Rolldown for the production bundle.
`vite-plugin-singlefile` inlines the JS and CSS into one HTML, which is exactly
the delivery format we need. Dev server, HMR, TS and asset handling come free.
The previous hand-rolled `esbuild` script worked, but gave no dev server, no
type checking and no CSS pipeline.

### Language — **TypeScript 6.0 (strict)**

Geometry code is coordinate soup; the compiler is the cheapest reviewer. TS 6.0
is the newest line that `typescript-eslint` 8.74 supports (`< 6.1`). TypeScript
7.0 is the native compiler and is not yet in the lint toolchain's support
window, so we pin 6.0.3 and revisit when the ecosystem catches up.

### UI — **plain DOM + a 40-line store**

The panel is ten controls. React would be more code, more bytes and a second
rendering model to reason about. A typed store with `subscribe()` keeps the
scene and the DOM in sync without a framework.

### Tests — **Vitest 5 + Playwright 1.65**

- Vitest for the parts that must be provably right: `derive(spec)`, camera
  framing, store, seeded RNG. Fast, no browser.
- Playwright against the **built `index.html` opened over `file://`** — the same
  artefact the user double-clicks. Uses the installed Chrome (`channel:
'chrome'`) so no 150 MB browser download.

### Lint / format — **ESLint 10 (flat) + typescript-eslint 8.74 + Prettier 3.10**

Biome is faster and simpler, but type-aware ESLint rules catch real three.js
mistakes (floating promises, unnecessary assertions, unsafe `any`). Prettier
owns whitespace; `eslint-config-prettier` stops the two fighting.

### Assets — **procedural now, glTF pipeline later**

All geometry is boxes, cylinders and capsules; all textures are canvas-drawn.
That keeps the deliverable tiny and offline. When real scanned furniture or a
textured floor arrives, the path is glTF/GLB + Draco or meshopt + KTX2, loaded
through `GLTFLoader`. It is deliberately not in the critical path yet.

## 5. Architecture principles

1. **One source of truth.** `Spec` (metres) is the only input. `derive(spec)`
   computes every position, clearance and count. Builders never invent numbers.
2. **Pure where it matters.** Spec maths, camera framing and RNG are pure
   functions with unit tests. three.js objects are created only in builders.
3. **No globals.** The app owns the renderer, scene, camera and store; builders
   receive what they need. The old module-level `let doorGroup` pattern is gone.
4. **Visibility is data.** Each view is a record of `{ cutaway, rightWall,
ceiling, rotate, camera }`; applying it is one function.
5. **Determinism.** Canvas textures use a seeded PRNG, not `Math.random()`.
6. **Progressive enhancement.** If WebGL2 is unavailable, show a readable
   message instead of a blank canvas. Reduced-motion users get instant camera
   cuts.

## 6. What "state of the art" means here

Not "use the newest renderer". It means:

- the **right** tool per constraint (WebGL2 over WebGPU, vanilla over React);
- **current** versions of the tools that are chosen (Vite 8, three 187,
  TypeScript 6, ESLint 10, Vitest 5, Playwright 1.65);
- **automated proof** for the numbers (unit tests) and the artefact (e2e);
- **documentation** that explains the model, not just the code.

The glamorous upgrades — WebGPU, SSAO/bloom, CSG joinery, AR — are listed with
entry criteria in [ROADMAP.md](./ROADMAP.md). They are not skipped out of
laziness; they are sequenced behind the foundation.
