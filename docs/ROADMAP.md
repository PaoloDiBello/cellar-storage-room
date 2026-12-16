# Roadmap

Priority is set by the quality attributes in [STRATEGY.md](./STRATEGY.md):
correctness → clarity → reproducibility → performance → UX → extensibility.
Each item has an entry condition so it does not become decoration.

## P0 — foundation (shipped in 2.0)

| Item                                            | Acceptance                                                        |
| ----------------------------------------------- | ----------------------------------------------------------------- |
| Git repository + `.gitignore` + `.editorconfig` | `git status` clean after a build                                  |
| TypeScript strict, modular `src/`               | `npm run typecheck` passes; no module-level mutable scene state   |
| Pure `derive(spec)` + unit tests                | `npm test` covers walkway, knee space, door pier, shelf filtering |
| Vite 8 + single-file build                      | `npm run build` writes a self-contained root `index.html`         |
| Deterministic textures                          | Two consecutive loads produce identical pixels                    |
| three.js 0.187 migration                        | No deprecated APIs (`PCFShadowMap`, current addon paths)          |
| ESLint 10 + Prettier                            | `npm run lint` and `npm run format:check` pass                    |
| Playwright over `file://`                       | `npm run test:e2e` opens the built file and switches views        |
| Docs                                            | `docs/` explains strategy, architecture, decisions, model         |

## P1 — product polish (shipped in 2.0)

| Item                                            | Result                                                             |
| ----------------------------------------------- | ------------------------------------------------------------------ |
| Shareable URL state (`?view=plan&w=160&l=340…`) | `view` and all five dimensions, in cm                              |
| `localStorage` persistence                      | Key `cellar-storage:v2`; sanitised on load                         |
| Keyboard shortcuts                              | `1–4` views, `D/I/C/E` toggles, `R` reset, `S` save                |
| `prefers-reduced-motion`                        | Camera changes become instant cuts                                 |
| WebGL2 failure message                          | Readable fallback instead of a black canvas                        |
| Mobile panel                                    | Full-width panel capped at 58% height below 720 px                 |
| Opt-in visual captures                          | `VISUAL=1 npm run test:e2e` writes per-view PNGs to `test-results` |

Remaining polish: promote those captures to committed baselines once the layout
is signed off.

## Shipped after 2.0

- **GitHub Pages hosting** — the single-file build in the repository root is
  published at <https://paolodibello.github.io/cellar-storage-room/>; pushing a
  rebuilt `index.html` is the deploy.
- **MIT licence** — `LICENSE` at the root, so the model can be reused.
- **Continuous integration** — `.github/workflows/ci.yml` runs `format:check`,
  `build`, `check` and `test:e2e` on every push to `main`.
- **Build sheet** — `B` or `?sheet=1` renders an A3 landscape plan at 1:30, a
  1:20 elevation, a millimetre cut list and an assembly order from the same
  `derive()`; `Escape` closes it and the browser prints or saves it as PDF.
- **Visual gate** — the four views are compared against baselines rendered on
  the CI runner, so a moved shelf fails a pull request without a developer
  machine being able to poison the reference.
- **Spec-range sweep** — a grid plus 150 seeded specs assert the documented
  limits, the take-off arithmetic, determinism and well-formed drawings at every
  size the sliders allow, instead of trusting the defaults.
- **Nested cut list** — the pieces are laid out on merchant stock at a 4 mm
  kerf and the cheapest blank that holds them wins, so the sheet quotes boards
  and a real offcut instead of a flat 10% allowance.
- **Cutting layout and stock provenance** — every board is drawn to scale with
  each piece marked to match the cut list, the offcut hatched, and the stock
  sizes printed with where they come from (`STOCK_SOURCE`), so the board order is
  one a merchant can fill.
- **As-built reconciliation** — the finished room's photographs and video were
  read back into the model: mitred top with a jointing strip, chrome legs, no
  aprons, white shelves on diagonal brackets (the top one wrapping the corner),
  a white skirting, oval chrome legs with labels and a white marble laminate
  instead of oak under the pattern. The cut list follows, and the page carries
  an inlined SVG favicon rather than none. The contents were then stripped to
  the trug, crate, clear boxes and carton the photographs show, with the airer,
  mop, buckets, stool and toolbox removed.
- **Showcase layer** — a command palette on `Ctrl/⌘ K`, `/` or the Commands
  button that searches every action by label or keyword (`rankActions()` is
  pure and unit-tested); a four-step guided tour on `T` that fades the chrome
  and stops when the model is touched; polite toasts for save/reset; a serif
  display face, segmented view control, branded footer and a vignette over the
  render.
- **First-load motion** — the camera opens slightly wide and settles into the
  framed view, and the panel rises in, both suppressed under
  `prefers-reduced-motion`.
- **Reference-accurate graphics** — the three latest close-up photographs drove
  a PBR pass: a PMREM-prefiltered room environment (ceiling pools, white walls,
  grey floor) gives the chrome legs, lever, brass screw heads and satin joint
  strip real reflections; Neutral tone mapping replaced ACES; the marble
  laminate gained jagged cloudy grey islands with broken cracked contours,
  wandering fracture seams and branched hairlines at 2048 px; the floor moved to
  a 30 mm studded rubber pattern; walls carry a
  faint roller texture and shelves a white emissive floor; contact-shadow decals
  seat the shelves and worktop against the wall; the socket matches the double
  UK plate and reads at its real height; legs wear printed paper labels.
- **Presets removed** — the four named starting points (and their picker,
  palette entries, `?preset=` handling and tests) were taken out after the
  close-up review: the study is one real room, and a menu of invented layouts
  was noise. Share links now carry only views and dimensions.
- **Share link and slider fills** — `L` or the footer button copies a link built
  from the live state rather than the debounced address bar, with a legacy
  fallback over `file://` and an honest failure state; the dimension sliders
  gained filled tracks, larger thumbs and press feedback, and clicking the
  build sheet's backdrop now closes it.
- **On-demand rendering** — an idle room draws no frames. A single
  `requestAnimationFrame` is queued per state change, resize, orbit drag or
  camera tween; `OrbitControls` inertia re-queues itself through `change` until
  it settles. On software WebGL a permanent 60 Hz loop starved the main thread,
  so clicks, tests and the share toast all raced against multi-second frames;
  drawing only when something changes keeps the page responsive and the
  transient UI (share confirmation, reset window, toasts) observable, and saves
  battery on a real GPU. CI still runs two Playwright workers on the runner.
- **Touch, keyboard and presentation polish** — 36 px minimum button heights
  and larger toggle hit areas, a focusable canvas with a visible focus ring and
  double-click reset, a panel collapse that is remembered across reloads, a
  fullscreen button in the panel head, and panel collapse persistence. The
  bottom-corner keyboard cheat sheet was later removed: it read as a wall of
  text over the model, and the command palette already shows each shortcut
  beside its action.

## P2 — the next level

| Item                                          | Why                                         | Entry condition                                           |
| --------------------------------------------- | ------------------------------------------- | --------------------------------------------------------- |
| WebGPU renderer behind a flag                 | Better lights/shadows on supported browsers | WebGPU baseline coverage acceptable; keep WebGL2 fallback |
| GTAO / soft AO behind a “Quality” toggle      | Ground contact and corners                  | 60 fps on integrated GPU at 1080p                         |
| Measurement tool (click two points)           | Answer “will it fit?” in-scene              | Raycasting + snapping design                              |
| glTF/GLB asset pipeline (Draco/meshopt, KTX2) | Real furniture and scanned floor            | An actual asset to load; stays offline-inlined or sidecar |
| CSG joinery (`three-bvh-csg`)                 | Realistic worktop cut-outs, notched shelves | Only where boxes cannot express the shape                 |
| DXF/SVG plan import                           | Start from a real drawing                   | A drawing with a known scale                              |
| WebXR / AR view                               | Stand in the room with a phone              | Needs a headset test; Pages is already HTTPS              |

## Non-goals

- Photoreal rendering or path tracing — this is a measuring tool.
- Multi-room / whole-house modelling — one room, done well.
- Editing geometry in the browser — dimensions are the editable surface.
- A CMS or backend — the file is the product.
