import { mm } from '../core/math';
import type { Derived } from '../types';
import { LEG_INSET } from './derive';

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
/** Board bought over and above the finished area. */
const WASTE_ALLOWANCE = 0.1;

export type Stock = 'worktop' | 'shelf' | 'apron' | 'steel';

export interface CutItem {
  id: string;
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

export interface Takeoff {
  items: CutItem[];
  /** Finished board area by stock, m². */
  areas: Record<'worktop' | 'shelf' | 'apron', number>;
  /** Board area including the cutting allowance, m². */
  boardArea: number;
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
      label: 'Apron — long front edge',
      length: mm(top.leftLength),
      width: APRON_DEPTH,
      thickness: APRON_THICKNESS,
      qty: 1,
      stock: 'apron',
    },
    {
      id: 'apron-return',
      label: 'Apron — back return',
      length: mm(top.backLength),
      width: APRON_DEPTH,
      thickness: APRON_THICKNESS,
      qty: 1,
      stock: 'apron',
    },
    {
      id: 'apron-end',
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
    `Allow ${Math.round(WASTE_ALLOWANCE * 100)}% on board area (${(finished * WASTE_ALLOWANCE).toFixed(2)} m²) for cutting and waste.`,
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
    boardArea: finished * (1 + WASTE_ALLOWANCE),
    longestPiece,
    notes,
    assembly,
  };
}
