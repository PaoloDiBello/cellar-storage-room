/**
 * Cutting layout for the build sheet.
 *
 * The sheet used to order board area plus a flat 10% allowance. That number is
 * a guess in both directions: it over-orders a small job and under-orders a long
 * run that has to be bought in one piece. This module places the real rectangles
 * on the stock that has to be bought — at a given blade kerf — so the sheet can
 * quote boards and offcuts instead of a percentage.
 *
 * Two things are deliberate:
 *
 * - **No rotation.** Grain runs along the board's long axis, so a piece slides,
 *   it never turns. Allowing rotation would pack tighter and be wrong.
 * - **The stock is chosen, not assumed.** A 3 m run and a 0.9 m return fit on
 *   one 4.1 m blank and need two 3.05 m ones, so the cheapest blank that holds
 *   the pieces is part of the answer, not an input.
 */

/** Saw blade, mm. Every pair of cuts is separated by this much. */
export const KERF = 4;

export interface BoardSize {
  /** Along the grain, mm. */
  length: number;
  /** Across the grain, mm. */
  width: number;
}

export interface PackPiece {
  id: string;
  /** Sheet mark, e.g. `A`, tying the piece to a cut-list row. */
  mark: string;
  label: string;
  /** Along the grain, mm. */
  length: number;
  /** Across the grain, mm. */
  width: number;
}

export interface PackedPiece extends PackPiece {
  /** From the board's left edge, mm. */
  x: number;
  /** From the board's near edge, mm. */
  y: number;
}

export interface PackedBoard extends BoardSize {
  pieces: PackedPiece[];
  /** Area of the pieces on this board, m². */
  usedArea: number;
  /** Board area this board does not use, m². */
  wasteArea: number;
}

export interface Nesting {
  size: BoardSize;
  /** True when no catalogue board holds the pieces, so the blank is cut to suit. */
  custom: boolean;
  kerf: number;
  boards: PackedBoard[];
  /** Area of every piece placed, m². */
  placedArea: number;
  /** Area of the boards that have to be bought, m². */
  boardArea: number;
  wasteArea: number;
  /** Offcut as a fraction of the boards bought, 0–1. */
  wasteFraction: number;
}

const area = (length: number, width: number): number => (length * width) / 1_000_000;

function emptyBoard(size: BoardSize): PackedBoard {
  return { length: size.length, width: size.width, pieces: [], usedArea: 0, wasteArea: 0 };
}

/**
 * Fill boards in rows: left to right along the grain, then up the board, then a
 * new board. Simple on purpose — the pieces on a domestic job are few, and a
 * layout a joiner can read at a glance beats a clever one.
 */
function layOut(order: readonly PackPiece[], size: BoardSize, kerf: number): PackedBoard[] {
  const boards: PackedBoard[] = [];
  let board = emptyBoard(size);
  boards.push(board);
  let x = 0;
  let y = 0;
  let rowWidth = 0;

  for (const piece of order) {
    /* Out of room along the grain: start a new row above this one. */
    if (x > 0 && x + piece.length > size.length) {
      y += rowWidth + kerf;
      x = 0;
      rowWidth = 0;
    }
    /* Out of room across the grain: start a new board. */
    if (y + piece.width > size.width) {
      board = emptyBoard(size);
      boards.push(board);
      x = 0;
      y = 0;
      rowWidth = 0;
    }
    board.pieces.push({ ...piece, x, y });
    x += piece.length + kerf;
    rowWidth = Math.max(rowWidth, piece.width);
  }

  for (const placed of boards) {
    placed.usedArea = placed.pieces.reduce(
      (sum, piece) => sum + area(piece.length, piece.width),
      0,
    );
    placed.wasteArea = area(placed.length, placed.width) - placed.usedArea;
  }
  return boards;
}

function* permutations<T>(items: readonly T[], prefix: T[] = []): Generator<T[]> {
  if (items.length === 0) {
    yield prefix;
    return;
  }
  for (const [index, item] of items.entries()) {
    const rest = [...items.slice(0, index), ...items.slice(index + 1)];
    yield* permutations(rest, [...prefix, item]);
  }
}

/**
 * Orderings worth trying. Every order of a handful of pieces is cheap to test;
 * past that the sorted heuristics are within a board of optimal in practice and
 * keep the sweep fast.
 */
function candidateOrders(pieces: readonly PackPiece[]): PackPiece[][] {
  if (pieces.length <= 5) return [...permutations(pieces)];
  return [
    [...pieces].sort((a, b) => b.width - a.width),
    [...pieces].sort((a, b) => b.length - a.length),
    [...pieces].sort((a, b) => b.length * b.width - a.length * a.width),
  ];
}

/** Fewest boards first, then the least offcut on the same number of boards. */
function better(candidate: PackedBoard[], current: PackedBoard[] | null): boolean {
  if (!current) return true;
  if (candidate.length !== current.length) return candidate.length < current.length;
  const waste = (boards: PackedBoard[]): number =>
    boards.reduce((sum, board) => sum + board.wasteArea, 0);
  return waste(candidate) < waste(current) - 1e-9;
}

/** A single blank of `size` holding `pieces`, in the cheapest order found. */
export function nest(pieces: readonly PackPiece[], size: BoardSize, kerf = KERF): Nesting {
  let best: PackedBoard[] | null = null;
  for (const order of candidateOrders(pieces)) {
    const layout = layOut(order, size, kerf);
    if (better(layout, best)) best = layout;
  }
  /* No pieces: still one board to buy, because the stock has to turn up. */
  const boards = best ?? [emptyBoard(size)];
  const boardArea = boards.reduce((sum, board) => sum + area(board.length, board.width), 0);
  const placedArea = boards.reduce((sum, board) => sum + board.usedArea, 0);
  const wasteArea = boardArea - placedArea;
  return {
    size,
    custom: false,
    kerf,
    boards,
    placedArea,
    boardArea,
    wasteArea,
    wasteFraction: boardArea > 0 ? wasteArea / boardArea : 0,
  };
}

/** The smallest blank in `catalogue` that holds every piece, cut to suit if none does. */
export function nestOnCatalogue(
  pieces: readonly PackPiece[],
  catalogue: readonly BoardSize[],
  kerf = KERF,
): Nesting {
  const needs = pieces.reduce(
    (worst, piece) => ({
      length: Math.max(worst.length, piece.length),
      width: Math.max(worst.width, piece.width),
    }),
    { length: 0, width: 0 },
  );

  let best: Nesting | null = null;
  for (const size of catalogue) {
    if (size.length < needs.length || size.width < needs.width) continue;
    const candidate = nest(pieces, size, kerf);
    if (
      !best ||
      candidate.boardArea < best.boardArea - 1e-9 ||
      (Math.abs(candidate.boardArea - best.boardArea) <= 1e-9 &&
        candidate.boards.length < best.boards.length)
    ) {
      best = candidate;
    }
  }
  if (best) return best;

  /*
   * Nothing in the catalogue is long enough: a made-to-length blank. The width
   * stays a stock width where one holds the pieces — nobody sells a 300 mm
   * board just because the shelf happens to be 300 mm deep.
   */
  const widths = [...new Set(catalogue.map((size) => size.width))].sort((a, b) => a - b);
  const custom = {
    length: Math.max(needs.length, ...catalogue.map((size) => size.length)),
    width: widths.find((width) => width >= needs.width) ?? needs.width,
  };
  return { ...nest(pieces, custom, kerf), custom: true };
}
