import { mm } from '../core/math';
import type { Derived } from '../types';
import { LEG_INSET } from './derive';
import { KERF, nestOnCatalogue, type BoardSize, type Nesting, type PackPiece } from './packing';

/**
 * The bill of materials behind the build sheet. It is a projection of the same
 * `Derived` model that drives the 3D scene, so the drawing, the cut list and
 * the geometry cannot disagree.
 */

const APRON_DEPTH = 70;
const APRON_THICKNESS = 18;
const LEG_SECTION = 32;
const BRACKET_DEPTH = 120;
const BRACKET_THICKNESS = 16;
/**
 * Stock the sheet may buy, mm — merchant sizes, not dimensions chosen to make
 * the nesting come out tidy. UK worktops are sold 3.0 / 3.6 / 4.1 m long and
 * 620 mm deep (a 600 mm carcass plus overhang), with a 3050 × 900 breakfast bar
 * for a deeper top; sheet goods come 2440 × 1220 (8 × 4 ft) and 3050 × 1220
 * (10 × 4 ft). Keeping the catalogue to purchasable blanks is what makes the
 * "cheapest blank" the nesting picks an order someone can actually place.
 */
export const BOARD_CATALOGUE = {
  worktop: [
    { length: 3050, width: 620 },
    { length: 3600, width: 620 },
    { length: 4100, width: 620 },
    { length: 3050, width: 900 },
  ],
  shelf: [
    { length: 2440, width: 1220 },
    { length: 3050, width: 1220 },
  ],
  apron: [
    { length: 2440, width: 1220 },
    { length: 3050, width: 1220 },
  ],
} as const satisfies Record<string, readonly BoardSize[]>;

/**
 * Where the catalogue comes from, so the sheet can say it rather than asking the
 * reader to trust four numbers. Ranges move between merchants and seasons, which
 * is why the last line is always "check the supplier's list".
 */
export const STOCK_SOURCE = {
  /** Printed under the cutting layout. */
  basis:
    'Stock: merchant sizes — worktop blanks 3050 / 3600 / 4100 × 620 and a 3050 × 900 breakfast bar; sheet goods 2440 / 3050 × 1220. Check the supplier’s list before ordering.',
  sources: [
    'Kronospan UK merchant worktop range: 38 mm square edge at 3050 × 620, breakfast bar at 3050 × 900.',
    'UK worktop stock lengths of 3.0 / 3.6 / 4.1 m at 600–620 mm deep, as listed by the large trade suppliers.',
    'Sheet goods at 2440 × 1220 (8 × 4 ft) and 3050 × 1220 (10 × 4 ft), the two lengths MDF is pressed in.',
  ],
} as const;

export type Stock = 'worktop' | 'shelf' | 'apron' | 'steel';

export interface CutItem {
  id: string;
  /** Cut-list mark, e.g. `A`; absent for steel, which is not nested on a board. */
  mark?: string;
  label: string;
  /** Principal dimension, mm. */
  length: number;
  /** Second dimension, mm. */
  width: number;
  /** Board thickness or steel section, mm. */
  thickness: number;
  qty: number;
  stock: Stock;
  note?: string;
}

export type BoardStock = 'worktop' | 'shelf' | 'apron';

/** A stock board the sheet asks the builder to buy, and what sits on it. */
export interface BoardPlan {
  stock: BoardStock;
  label: string;
  /** Cut-list marks that land on this stock, in cut-list order. */
  marks: string[];
  thickness: number;
  /** Boards of this stock needed. */
  count: number;
  nesting: Nesting;
}

export interface Takeoff {
  items: CutItem[];
  /** Finished board area by stock, m². */
  areas: Record<BoardStock, number>;
  /** Boards to buy, with every piece laid out on them. */
  boards: BoardPlan[];
  /** Boards to buy, all stocks. */
  boardCount: number;
  /** Board area of those boards, m² — what is ordered, not what is used. */
  boardArea: number;
  /** Offcut left on the boards bought, m². */
  wasteArea: number;
  /** Offcut as a fraction of the boards bought. */
  wasteFraction: number;
  /** Longest single piece, mm — the stock length to check before ordering. */
  longestPiece: number;
  notes: string[];
  /** The order to build it in, as short imperative steps. */
  assembly: string[];
}

export const STOCK_LABEL: Record<Stock, string> = {
  worktop: 'Worktop, 38 mm',
  shelf: 'Shelf, 24 mm',
  apron: 'Apron, 18 mm',
  steel: 'Steel',
};

/** Board area of one cut item, in m², for the quantities ordered. */
function itemArea(item: CutItem): number {
  return (item.length / 1000) * (item.width / 1000) * item.qty;
}

export function buildTakeoff(d: Derived): Takeoff {
  const top = d.worktop;
  const shelf = d.shelves;
  const { width, length, height } = d.spec;

  const legLength = mm(top.height - top.thickness);
  const shelfCount = shelf.heights.length;
  const bracketCount = shelfCount * shelf.bracketZs.length;

  const items: CutItem[] = [
    {
      id: 'worktop-run',
      mark: 'A',
      label: 'Worktop — long run',
      length: mm(top.leftLength),
      width: mm(top.depth),
      thickness: mm(top.thickness),
      qty: 1,
      stock: 'worktop',
      note: 'Keep in one piece; includes the inside corner.',
    },
    {
      id: 'worktop-return',
      mark: 'B',
      label: 'Worktop — back return',
      length: mm(top.backLength),
      width: mm(top.depth),
      thickness: mm(top.thickness),
      qty: 1,
      stock: 'worktop',
      note: `Butts into the long run ${mm(top.backLength)} mm from the blank wall.`,
    },
    {
      id: 'shelf',
      mark: 'C',
      label: 'Shelf',
      length: mm(shelf.length),
      width: mm(shelf.depth),
      thickness: mm(shelf.thickness),
      qty: shelfCount,
      stock: 'shelf',
      note:
        shelfCount > 0
          ? `At ${shelf.heights.map((h) => mm(h)).join(' / ')} mm above the floor.`
          : undefined,
    },
    {
      id: 'apron-front',
      mark: 'D',
      label: 'Apron — long front edge',
      length: mm(top.leftLength),
      width: APRON_DEPTH,
      thickness: APRON_THICKNESS,
      qty: 1,
      stock: 'apron',
    },
    {
      id: 'apron-return',
      mark: 'E',
      label: 'Apron — back return',
      length: mm(top.backLength),
      width: APRON_DEPTH,
      thickness: APRON_THICKNESS,
      qty: 1,
      stock: 'apron',
    },
    {
      id: 'apron-end',
      mark: 'F',
      label: 'Apron — entrance end',
      length: mm(top.depth),
      width: APRON_DEPTH,
      thickness: APRON_THICKNESS,
      qty: 1,
      stock: 'apron',
    },
    {
      id: 'leg',
      label: 'Steel leg',
      length: legLength,
      width: LEG_SECTION,
      thickness: LEG_SECTION,
      qty: top.legs.length,
      stock: 'steel',
      note: `${mm(LEG_INSET)} mm in from the front edge.`,
    },
    {
      id: 'bracket',
      label: 'Shelf bracket',
      length: mm(shelf.depth - 0.04),
      width: BRACKET_DEPTH,
      thickness: BRACKET_THICKNESS,
      qty: bracketCount,
      stock: 'steel',
      note: 'One pair per bracket position.',
    },
  ];

  const areas = {
    worktop: items
      .filter((item) => item.stock === 'worktop')
      .reduce((sum, item) => sum + itemArea(item), 0),
    shelf: items
      .filter((item) => item.stock === 'shelf')
      .reduce((sum, item) => sum + itemArea(item), 0),
    apron: items
      .filter((item) => item.stock === 'apron')
      .reduce((sum, item) => sum + itemArea(item), 0),
  };

  const finished = areas.worktop + areas.shelf + areas.apron;
  const longestPiece = Math.max(...items.map((item) => item.length));

  /* Lay the real pieces out on the real stock, rather than assuming 10% waste. */
  const boards: BoardPlan[] = (['worktop', 'shelf', 'apron'] as const)
    .map((stock) => {
      const candidates = items.filter((item) => item.stock === stock);
      const pieces: PackPiece[] = candidates.flatMap((item) =>
        Array.from({ length: item.qty }, (_, copy) => ({
          id: `${item.id}-${copy + 1}`,
          mark: item.mark ?? '',
          label: item.label,
          length: item.length,
          width: item.width,
        })),
      );
      const nesting = nestOnCatalogue(pieces, BOARD_CATALOGUE[stock], KERF);
      return {
        stock,
        label: STOCK_LABEL[stock],
        marks: [...new Set(candidates.flatMap((item) => (item.mark ? [item.mark] : [])))],
        thickness: candidates.reduce((worst, item) => Math.max(worst, item.thickness), 0),
        count: nesting.boards.length,
        nesting,
      } satisfies BoardPlan;
    })
    /* A level with no pieces is not a board to buy. */
    .filter((plan) => plan.nesting.placedArea > 0);

  const boardArea = boards.reduce((sum, plan) => sum + plan.nesting.boardArea, 0);
  const placedArea = boards.reduce((sum, plan) => sum + plan.nesting.placedArea, 0);
  const wasteArea = boardArea - placedArea;
  const boardCount = boards.reduce((sum, plan) => sum + plan.count, 0);
  const wasteFraction = boardArea > 0 ? wasteArea / boardArea : 0;
  const custom = boards.some((plan) => plan.nesting.custom);

  const firstShelf = shelf.heights[0];
  const secondShelf = shelf.heights[1];
  const shelfNote =
    firstShelf === undefined
      ? 'No shelf fits under this ceiling.'
      : secondShelf === undefined
        ? `One shelf, ${mm(firstShelf - top.height)} mm above the worktop.`
        : `First shelf ${mm(firstShelf - top.height)} mm above the worktop, ${mm(secondShelf - firstShelf)} mm between shelves.`;

  const notes = [
    `Long run ${mm(top.leftLength)} mm in one piece; the return butts into it at the inside corner.`,
    `Knee space ${mm(d.kneeSpaceLength)} mm long, with ${mm(d.walkway)} mm of walkway beside it.`,
    shelfNote,
    `Door ${mm(d.door.width)} × ${mm(d.door.height)} mm, hinged on the right and opening inward.`,
    `Boards to buy: ${boards.map((plan) => `${plan.count} × ${plan.nesting.size.length} × ${plan.nesting.size.width} × ${plan.thickness} mm ${plan.stock} (${Math.round(plan.nesting.wasteFraction * 100)}% offcut)`).join('; ')}.`,
    `Finished ${finished.toFixed(2)} m² on ${boardCount} board${boardCount === 1 ? '' : 's'}; offcut ${Math.round(wasteFraction * 100)}% (${wasteArea.toFixed(2)} m²)${custom ? '; the long run needs a made-to-length blank' : ''}${wasteFraction > 0.4 && !custom ? '; keep the offcuts as stock' : ''}.`,
    `Room ${mm(width)} × ${mm(length)} × ${mm(height)} mm; check all site dimensions before cutting.`,
  ];

  /* Working order, in the sequence that avoids reworking anything. */
  const assembly = [
    `Set out the top ${mm(top.height)} mm high and ${mm(top.depth)} mm deep, starting ${mm(top.startZ)} mm in from the entrance wall.`,
    `Fix ${top.legs.length} legs ${mm(LEG_INSET)} mm in from the front edge, then screw the aprons to the underside.`,
    firstShelf === undefined
      ? 'No shelf: the ceiling is too low for one above the worktop.'
      : `Hang ${shelf.heights.length === 1 ? 'one shelf' : 'two shelves'} ${mm(firstShelf - top.height)} mm above the top${secondShelf === undefined ? '' : ` and ${mm(secondShelf - firstShelf)} mm apart`}, on the bracket centres in the plan.`,
    `Hang the door on the right, then check the ${mm(d.door.pierToWorktop)} mm pier and the swing.`,
  ];

  return {
    items,
    areas,
    boards,
    boardCount,
    boardArea,
    wasteArea,
    wasteFraction,
    longestPiece,
    notes,
    assembly,
  };
}
