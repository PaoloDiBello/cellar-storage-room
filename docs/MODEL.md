# Model reference — dimensions and derivations

All values in metres. `Spec` is the only input; `derive(spec)` returns every
number a builder may use.

## 1. Layout the defaults describe

| Item              | Default                       | Notes                              |
| ----------------- | ----------------------------- | ---------------------------------- |
| Worktop height    | 0.90                          | editable                           |
| Worktop depth     | 0.60                          | editable                           |
| Worktop shape     | **L** — left wall + back wall | two boards, mitred at the corner   |
| Clear walkway     | 0.90                          | derived from width − worktop depth |
| Shelves           | 2 boards on the left wall     | the top one wraps the corner       |
| Under the worktop | open knee space               | no doors or drawers                |
| Right wall        | blank                         | ghosted in the 3D view             |

## 2. Spec defaults

| Field             | Value                       | Notes                                   |
| ----------------- | --------------------------- | --------------------------------------- |
| Room width `W`    | 1.50                        | 0.60 worktop + 0.90 walkway             |
| Room length `L`   | 3.30                        |                                         |
| Room height `H`   | 2.20                        |                                         |
| Worktop start     | 0.30 from the entrance wall |                                         |
| Shelf heights     | 1.32 and 1.68               | dropped if above `H − 0.25`             |
| Shelf depth       | 0.30                        | cannot exceed the worktop depth         |
| Door leaf         | 0.78 × 2.02                 | must fit the entrance wall              |
| Wall thickness    | 0.10                        | construction constant, not in the panel |
| Worktop thickness | 0.038                       | marble-effect laminate, square edge     |
| Socket            | 146 × 86 faceplate, 1.18 up | UK double socket                        |

## 3. Derived values

| Value                | Formula                                     | Default     |
| -------------------- | ------------------------------------------- | ----------- |
| Walkway              | `W − worktopDepth`                          | 0.90        |
| Knee-space length    | `L − worktopStart`                          | 3.00        |
| Left worktop run     | `z ∈ [worktopStart, L]` at `x ∈ [W − d, W]` | 0.60 × 3.00 |
| Back worktop return  | `x ∈ [0, W]` at `z ∈ [L − d, L]`, mitred    | 1.50 × 0.60 |
| Left shelf runs      | `z ∈ [0.35, L]` at `x ∈ [W − d, W]`         | 0.30 × 2.95 |
| Back shelf run       | top shelf only, `x ∈ [0.05, W]`, mitred     | 0.30 × 1.45 |
| Door hinge           | `x = 0.06` (next to the blank wall)         | —           |
| Door latch           | `x = 0.06 + doorWidth`                      | 0.84        |
| Pier to worktop wall | `W − latch`                                 | 0.66        |
| Door swing clearance | `W − worktopDepth − latch`                  | 0.06        |
| Ladder clearance     | `walkway − 0.30`                            | 0.60        |

## 4. Guard rails

`sanitizeWithReport()` runs before `derive()` and records every value it had to
change:

| Rule                        | Consequence                                              |
| --------------------------- | -------------------------------------------------------- |
| walkway ≥ 0.45              | worktop depth is capped instead of narrowing the passage |
| worktop run ≥ 0.80          | worktop start is capped                                  |
| door width ≤ `W − 0.30`     | the opening keeps a pier to the worktop wall             |
| door height ≤ `H − 0.12`    | the head clears the ceiling                              |
| shelf depth ≤ worktop depth | a board cannot overhang the top                          |
| shelf heights < `H − 0.25`  | low rooms simply get fewer shelves                       |

## 5. Door

- Leaf **0.78 × 2.02**, opening between `x = 0.06` and `x = 0.84`.
- Hinged on the **right** (blank-wall side), opening **inward** ~95°, so the
  leaf stands inside the room along the blank right wall.
- Three butt hinges on the hinge jamb.
- One satin-chrome **lever on a 52 mm rose**, 1.02 m up, set back 75 mm from the
  latch edge, **room-facing side only** (the corridor face is plain).
- Two raised panels per face.

## 6. Contents (indicative sizes)

The model holds only what the finished room's photographs show. Earlier passes
carried a stool, a toolbox, a clothes airer, a mop and builders' buckets; none of
them appear in any photograph, so they were removed.

| Item                      | Size (m)                       |
| ------------------------- | ------------------------------ |
| Really Useful–style boxes | 0.50 × 0.23 × 0.36, three high |
| 80-litre clear boxes      | 0.52 × 0.40 × 0.42             |
| Orange trug               | Ø 0.47 rim, 0.30 high          |
| Yellow crate              | 0.30 × 0.20 × 0.22             |
| Carton                    | 0.52 × 0.24 × 0.27             |
| Blue tarpaulin (folded)   | 0.55 × 0.40, about 0.15 high   |
| Garden hose (coiled)      | Ø 0.30 coil, 15 mm             |
| Cable reel                | Ø 0.22 × 0.09                  |
| Ladder (folded)           | 2.00 long × 0.43 wide          |

The three-high stack sits under the bench just inside the door with the row of
80-litre boxes beyond it, the trug and crate stand on the left run short of the
mitre, the carton sits on the top back shelf, and the tarpaulin, hose and reel
fill the knee space by the corner. Contents exist to make the
clearances legible; they are sized to fit the default room and are not
collision-checked.

## 7. Ladder

The worktop occupies the wall the ladder used to rest on, so the model keeps it
in one place: leaning on the blank right wall with its base 0.30 m out. That
leaves `walkway − 0.30` — 0.60 m by default — to pass, reported as _Walkway at
ladder_. The ladder belongs to the contents, so the **Contents** toggle hides it
with everything else.

## 8. Changing the model

1. Edit `DEFAULT_SPEC` or `SPEC_LIMITS` in `src/config/defaults.ts` for
   assumptions.
2. Edit `derive()` in `src/model/derive.ts` only for a **new derived quantity**;
   add a unit test in `tests/unit/derive.test.ts`.
3. Edit the relevant builder in `src/model/` for geometry.
4. `npm run build`, then open `index.html`.
