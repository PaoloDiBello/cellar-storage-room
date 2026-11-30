import { mm } from '../core/math';
import { LEG_SECTION, type BoardPlan } from '../model/takeoff';
import type { Derived } from '../types';

/**
 * Scaled drawings for the build sheet. Everything is emitted as SVG sized in
 * millimetres, so a 1:25 drawing really is 1:25 when the sheet is printed at
 * A3. These functions are pure string builders: no DOM, no canvas, no fonts to
 * load — the same input always produces the same drawing.
 */

/** Standard architectural scales. Larger drawing first (smaller denominator). */
export const DRAWING_SCALES = [20, 25, 30, 40, 50] as const;

/** Space around the room for dimension lines and labels, in paper mm. */
const PAD = 14;

/** The plan shares the sheet with a cutting layout, so it gets a shorter box. */
export const PLAN_BOX = { width: 140, height: 150 };
export const ELEVATION_BOX = { width: 220, height: 162 };

export interface Drawing {
  /** Complete, self-contained `<svg>` markup. */
  svg: string;
  /** Denominator of the scale, e.g. 25 for 1:25. */
  scale: number;
}

/** Pick the largest standard scale whose drawing fits the box. */
export function chooseScale(
  realWidth: number,
  realHeight: number,
  boxWidth: number,
  boxHeight: number,
  pad = PAD,
): number {
  const innerWidth = boxWidth - pad * 2;
  const innerHeight = boxHeight - pad * 2;
  for (const scale of DRAWING_SCALES) {
    if (realWidth / scale <= innerWidth + 1e-9 && realHeight / scale <= innerHeight + 1e-9) {
      return scale;
    }
  }
  return 50;
}

/* ------------------------------------------------------------------ utils */

function n(value: number): string {
  return (Math.round(value * 10) / 10).toString();
}

const LINE = 'stroke-linecap="round" stroke-linejoin="round"';

function line(x1: number, y1: number, x2: number, y2: number, cls: string): string {
  return `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" class="${cls}" ${LINE}/>`;
}

function rect(x: number, y: number, w: number, h: number, cls: string): string {
  return `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" class="${cls}"/>`;
}

function text(x: number, y: number, value: string, cls: string, extra = ''): string {
  return `<text x="${n(x)}" y="${n(y)}" class="${cls}" ${extra}>${value}</text>`;
}

function rotatedText(x: number, y: number, value: string, cls: string, angle: number): string {
  return text(x, y, value, cls, `transform="rotate(${angle} ${n(x)} ${n(y)})"`);
}

/** Horizontal dimension line with 45° ticks and a label above it. */
function hDim(x1: number, x2: number, y: number, label: string): string {
  const a = Math.min(x1, x2);
  const b = Math.max(x1, x2);
  const mid = (a + b) / 2;
  return [
    line(a, y, b, y, 'dimline'),
    line(a - 1, y + 1, a + 1, y - 1, 'dimline'),
    line(b - 1, y + 1, b + 1, y - 1, 'dimline'),
    text(mid, y - 1.1, label, 'dimtxt', 'text-anchor="middle"'),
  ].join('');
}

/** Vertical dimension line with 45° ticks and a rotated label. */
function vDim(y1: number, y2: number, x: number, label: string): string {
  const a = Math.min(y1, y2);
  const b = Math.max(y1, y2);
  const mid = (a + b) / 2;
  return [
    line(x, a, x, b, 'dimline'),
    line(x - 1, a - 1, x + 1, a + 1, 'dimline'),
    line(x - 1, b - 1, x + 1, b + 1, 'dimline'),
    rotatedText(x - 1.1, mid, label, 'dimtxt', -90),
  ].join('');
}

/** Shared linework and type styles, scoped to one drawing. */
function styles(prefix: string): string {
  return `<style>
    .paper { fill: #fffdf8; }
    .floor { fill: #fbf8f1; }
    .wall { fill: #e9e4d9; stroke: #1b1d20; stroke-width: 0.35; stroke-linejoin: round; }
    .outline { fill: none; stroke: #1b1d20; stroke-width: 0.5; }
    .thin { fill: none; stroke: #1b1d20; stroke-width: 0.25; }
    /* The jointing strip across the mitre, not a cut line. */
    .joint { fill: none; stroke: #aab0b5; stroke-width: 0.9; }
    .soft { fill: none; stroke: #8a8f96; stroke-width: 0.22; }
    .skirting { fill: #f4f1ea; stroke: #c9c4b8; stroke-width: 0.2; }
    .dash { fill: none; stroke: #6b7076; stroke-width: 0.22; stroke-dasharray: 2 1.3; }
    /* Worktop: white marble laminate, hatched cool like the board. */
    .worktop { fill: url(#hatch-${prefix}); stroke: #8f959b; stroke-width: 0.3; }
    .steel { fill: #5d666f; stroke: #2f353b; stroke-width: 0.2; }
    .shelf { fill: #f4f1e9; stroke: #a7a39a; stroke-width: 0.25; }
    .dimline { stroke: #5a6067; stroke-width: 0.16; }
    /* One SVG user unit is one paper millimetre here, so type is set in px. */
    .dimtxt { font: 2.5px/1 ui-monospace, 'SF Mono', Menlo, Consolas, monospace; fill: #2d3238; paint-order: stroke; stroke: #fffdf8; stroke-width: 1.1px; text-anchor: middle; }
    /* A paper-coloured halo keeps annotation type legible over hatching. */
    .lbl, .note, .key { paint-order: stroke; stroke: #fffdf8; stroke-width: 1.4px; stroke-linejoin: round; }
    .lbl { font: 600 2.3px/1 ui-sans-serif, system-ui, 'Segoe UI', sans-serif; fill: #4a5057; letter-spacing: 0.06em; }
    .note { font: 2.3px/1.15 ui-sans-serif, system-ui, 'Segoe UI', sans-serif; fill: #5a6067; }
    .key { font: 700 2.6px/1 ui-sans-serif, system-ui, 'Segoe UI', sans-serif; fill: #1b1d20; letter-spacing: 0.04em; }
    /* Cutting layout: the board is hatched offcut, the pieces sit solid on it. */
    .board-paper { fill: url(#offcut-${prefix}); }
    .board-edge { fill: none; stroke: #1b1d20; stroke-width: 0.4; }
    .board-mark { font: 700 3.2px/1 ui-sans-serif, system-ui, 'Segoe UI', sans-serif; fill: #2d3238; paint-order: stroke; stroke: #fffdf8; stroke-width: 1px; text-anchor: middle; }
    .board-note { font: 2.1px/1 ui-monospace, 'SF Mono', Menlo, Consolas, monospace; fill: #6b7076; }
    .board-lead { fill: none; stroke: #8a8f96; stroke-width: 0.18; stroke-dasharray: 1.2 1.1; }
  </style>`;
}

function defs(prefix: string): string {
  return `<defs>
    <pattern id="hatch-${prefix}" width="2.1" height="2.1" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="2.1" stroke="#b9bdc0" stroke-width="0.28"/>
    </pattern>
    <pattern id="offcut-${prefix}" width="1.7" height="1.7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="1.7" height="1.7" fill="#fbf7ec"/>
      <line x1="0" y1="0" x2="0" y2="1.7" stroke="#e2dbcb" stroke-width="0.24"/>
    </pattern>
  </defs>`;
}

function svgStart(width: number, height: number, label: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n(width)}mm" height="${n(height)}mm" viewBox="0 0 ${n(width)} ${n(height)}" role="img" aria-label="${label}">`;
}

/* ------------------------------------------------------------------- plan */

/**
 * Plan looking in from the doorway. Screen left is the worktop wall, so the
 * drawing matches the view a visitor gets walking in.
 */
export function planSvg(d: Derived): Drawing {
  const W = mm(d.spec.width);
  const L = mm(d.spec.length);
  const T = mm(d.wallThickness);
  const scale = chooseScale(W, L, PLAN_BOX.width, PLAN_BOX.height);
  const drawW = W / scale;
  const drawL = L / scale;
  const boxW = drawW + PAD * 2;
  /* Six extra millimetres under the room for the two stacked dimension lines. */
  const boxH = drawL + PAD * 2 + 6;
  const t = T / scale;

  /* World → paper. x runs right-to-left; z runs bottom-to-top. */
  const sx = (x: number): number => PAD + (W - x) / scale;
  const sy = (z: number): number => PAD + (L - z) / scale;
  const at = (x: number, z: number): string => `${n(sx(x))},${n(sy(z))}`;

  const parts: string[] = [
    svgStart(boxW, boxH, 'Scaled plan of the cellar storage room'),
    defs('plan'),
    styles('plan'),
  ];

  parts.push(rect(0, 0, boxW, boxH, 'paper'));
  parts.push(rect(PAD, PAD, drawW, drawL, 'floor'));

  /* Walls as a ring, with the doorway cut out of the entrance band. */
  parts.push(
    `<path class="wall" fill-rule="evenodd" d="M ${n(PAD - t)} ${n(PAD - t)} H ${n(PAD + drawW + t)} V ${n(PAD + drawL + t)} H ${n(PAD - t)} Z M ${n(PAD)} ${n(PAD)} H ${n(PAD + drawW)} V ${n(PAD + drawL)} H ${n(PAD)} Z"/>`,
  );
  const hingePx = sx(mm(d.door.hingeX));
  const latchPx = sx(mm(d.door.latchX));
  parts.push(rect(latchPx, PAD + drawL, hingePx - latchPx, t, 'paper'));
  parts.push(line(latchPx, PAD + drawL, latchPx, PAD + drawL + t, 'thin'));
  parts.push(line(hingePx, PAD + drawL, hingePx, PAD + drawL + t, 'thin'));

  /* Worktop footprint: long run on the left, return across the back. */
  const top = d.worktop;
  const worktopPoints = [
    at(W - mm(top.depth), mm(top.startZ)),
    at(W, mm(top.startZ)),
    at(W, L),
    at(0, L),
    at(0, L - mm(top.depth)),
    at(W - mm(top.depth), L - mm(top.depth)),
  ].join(' ');
  parts.push(`<polygon points="${worktopPoints}" class="worktop"/>`);
  /* The mitre, drawn as the jointing strip that covers it. */
  parts.push(line(sx(W - mm(top.depth)), sy(L - mm(top.depth)), sx(W), sy(L), 'joint'));

  /* Legs. */
  const legSize = Math.max(1.1, LEG_SECTION / scale);
  for (const leg of top.legs) {
    parts.push(
      rect(sx(mm(leg.x)) - legSize / 2, sy(mm(leg.z)) - legSize / 2, legSize, legSize, 'steel'),
    );
  }

  /* Shelves above: both runs, dashed, sharing the corner mitre. */
  const shelf = d.shelves;
  if (shelf.heights.length > 0) {
    const leftRun = [
      at(W - mm(shelf.depth), mm(shelf.z0)),
      at(W, mm(shelf.z0)),
      at(W, mm(shelf.z1)),
      at(W - mm(shelf.depth), mm(shelf.z1) - mm(shelf.depth)),
    ].join(' ');
    parts.push(`<polygon points="${leftRun}" class="dash"/>`);

    const backRun = [
      at(mm(shelf.backStart), L),
      at(W, L),
      at(W - mm(shelf.depth), L - mm(shelf.depth)),
      at(mm(shelf.backStart), L - mm(shelf.depth)),
    ].join(' ');
    parts.push(`<polygon points="${backRun}" class="dash"/>`);
  }

  /* Door leaf and swing, sampled so the arc needs no SVG flag guesswork. */
  const doorW = mm(d.door.width);
  const hingeX = mm(d.door.hingeX);
  /* The leaf is drawn against the room face of the entrance wall. */
  const hingeZ = 0;
  const open = Math.min(d.door.openingAngle, Math.acos(-hingeX / doorW) - 0.03);
  const steps = 28;
  const arc: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const angle = (open * i) / steps;
    const x = hingeX + doorW * Math.cos(angle);
    const z = hingeZ + doorW * Math.sin(angle);
    arc.push(`${n(sx(x))},${n(sy(z))}`);
  }
  parts.push(`<polyline points="${arc.join(' ')}" class="soft"/>`);
  const tipX = hingeX + doorW * Math.cos(open);
  const tipZ = hingeZ + doorW * Math.sin(open);
  parts.push(line(sx(hingeX), sy(hingeZ), sx(tipX), sy(tipZ), 'outline'));

  /* Ladder footprint on the blank wall, kept inside the room. */
  const ladderBase = 300;
  const ladderHalf = 215;
  const ladderZ = Math.min(1950, L - ladderHalf - 50);
  parts.push(
    rect(
      sx(ladderBase),
      sy(ladderZ + ladderHalf),
      ladderBase / scale,
      (ladderHalf * 2) / scale,
      'dash',
    ),
  );

  /* Socket on the back wall. */
  const socketX = mm(Math.min(0.3, d.spec.width - 0.22));
  const plate = 146 / scale;
  parts.push(rect(sx(socketX) - plate / 2, PAD - t, plate, t, 'paper'));
  parts.push(rect(sx(socketX) - plate / 2, PAD - t, plate, t, 'thin'));
  parts.push(line(sx(socketX), PAD, sx(socketX), PAD + 7, 'soft'));
  /*
   * Label the socket in clear floor, not on the worktop hatch: at 1:40 the
   * hatch swallows it, and at a narrow room the ladder label lands beside it.
   */
  const socketLabelY = sy(L - mm(top.depth)) + 7;
  parts.push(line(sx(socketX), PAD, sx(socketX), socketLabelY - 2.2, 'soft'));
  parts.push(text(sx(socketX) + 1, socketLabelY, 'SOCKET', 'note'));

  /* Dimensions around the outside. */
  const dimY = PAD + drawL + t + 8.5;
  parts.push(
    line(PAD, PAD + drawL + t, PAD, dimY + 1.5, 'soft'),
    line(PAD + drawW, PAD + drawL + t, PAD + drawW, dimY + 1.5, 'soft'),
  );
  parts.push(hDim(PAD, PAD + drawW, dimY, String(W)));
  parts.push(hDim(hingePx, latchPx, dimY + 4.4, String(doorW)));

  const dimX = 6;
  parts.push(
    line(PAD - t, PAD, dimX + 1.5, PAD, 'soft'),
    line(PAD - t, PAD + drawL, dimX + 1.5, PAD + drawL, 'soft'),
  );
  parts.push(vDim(PAD, PAD + drawL, dimX, String(L)));

  /* Worktop start, inside the room along the worktop wall. */
  parts.push(vDim(sy(0), sy(mm(top.startZ)), PAD + 6.5, String(mm(top.startZ))));

  /* Clear walkway across the room, clear of the ladder. */
  const walkY = sy(L * 0.475);
  parts.push(hDim(sx(0), sx(W - mm(top.depth)), walkY, `${mm(d.walkway)} CLEAR`));

  /* Labels: rotated along the runs, horizontal where there is room. */
  parts.push(
    rotatedText(
      sx(W - mm(top.depth) / 2),
      sy(L * 0.52),
      `WORKTOP ${mm(top.depth)} DEEP`,
      'lbl',
      -90,
    ),
  );
  if (shelf.heights.length > 0) {
    parts.push(
      rotatedText(sx(W - mm(shelf.depth) / 2), sy(mm(shelf.z0) + 140), 'SHELVES ABOVE', 'lbl', -90),
    );
  }
  /* Centred on the footprint, so it cannot collide with the socket note. */
  parts.push(rotatedText(sx(300), sy(ladderZ), 'LADDER', 'lbl', -90));
  /* Centred on the doorway, outside the room, so it cannot read as the wall. */
  parts.push(
    text(
      (hingePx + latchPx) / 2,
      PAD + drawL + t + 3.2,
      'ENTRANCE ↓',
      'key',
      'text-anchor="middle"',
    ),
  );
  parts.push(rotatedText(PAD + drawW + 8, PAD + drawL * 0.5, 'BLANK WALL', 'lbl', -90));

  parts.push('</svg>');
  return { svg: parts.join(''), scale };
}

/* -------------------------------------------------------------- elevation */

/**
 * Elevation of the worktop wall, seen from inside the room. Horizontal axis is
 * `z` (entrance at the left, back wall at the right), vertical is height.
 */
export function elevationSvg(d: Derived): Drawing {
  const L = mm(d.spec.length);
  const H = mm(d.spec.height);
  const scale = chooseScale(L, H, ELEVATION_BOX.width, ELEVATION_BOX.height);
  const drawW = L / scale;
  const drawH = H / scale;
  const boxW = drawW + PAD * 2;
  const boxH = drawH + PAD * 2;

  const ex = (z: number): number => PAD + z / scale;
  const ey = (y: number): number => PAD + (H - y) / scale;

  const top = d.worktop;
  const shelf = d.shelves;
  const parts: string[] = [
    svgStart(boxW, boxH, 'Scaled elevation of the worktop wall'),
    defs('elevation'),
    styles('elevation'),
  ];

  parts.push(rect(0, 0, boxW, boxH, 'paper'));
  parts.push(rect(PAD, PAD, drawW, drawH, 'floor'));

  /* Floor and ceiling lines, then the skirting the room actually has. */
  parts.push(line(PAD - 3, ey(0), PAD + drawW + 3, ey(0), 'outline'));
  parts.push(rect(PAD, ey(100), drawW, 100 / scale, 'skirting'));
  parts.push(line(PAD, ey(H), PAD + drawW, ey(H), 'thin'));
  parts.push(line(PAD, PAD, PAD, ey(0), 'thin'));
  parts.push(line(PAD + drawW, PAD, PAD + drawW, ey(0), 'thin'));

  /* Legs, then the top: draw order reads as depth. */
  const legW = Math.max(1.1, LEG_SECTION / scale);
  for (const leg of top.legs) {
    parts.push(
      rect(
        ex(mm(leg.z)) - legW / 2,
        ey(mm(top.height - top.thickness)),
        legW,
        ey(0) - ey(mm(top.height - top.thickness)),
        'steel',
      ),
    );
  }
  parts.push(
    rect(
      ex(mm(top.startZ)),
      ey(mm(top.height)),
      (L - mm(top.startZ)) / scale,
      mm(top.thickness) / scale,
      'worktop',
    ),
  );

  /* Back return, seen end-on at the right. */
  parts.push(
    rect(
      ex(L - mm(top.depth)),
      ey(mm(top.height)),
      mm(top.depth) / scale,
      mm(top.thickness) / scale,
      'worktop',
    ),
  );

  /* Shelves. */
  for (const height of shelf.heights) {
    parts.push(
      rect(
        ex(mm(shelf.z0)),
        ey(mm(height) + mm(shelf.thickness) / 2),
        mm(shelf.length) / scale,
        mm(shelf.thickness) / scale,
        'shelf',
      ),
    );
  }

  /* Knee space boundary. */
  parts.push(
    line(ex(mm(top.startZ)), ey(0), ex(mm(top.startZ)), ey(mm(top.height - top.thickness)), 'dash'),
  );

  /* Dimensions: total height left, build-up chain right, length below. */
  const leftX = PAD - 8.5;
  parts.push(
    line(PAD, PAD, leftX - 1.5, PAD, 'soft'),
    line(PAD, ey(0), leftX - 1.5, ey(0), 'soft'),
  );
  parts.push(vDim(PAD, ey(0), leftX, String(H)));

  const chainX = PAD + drawW + 8.5;
  const levels = [0, mm(top.height), ...shelf.heights.map((h) => mm(h)), H];
  const unique = levels.filter((value, index) => levels.indexOf(value) === index);
  for (let i = 0; i < unique.length - 1; i++) {
    const from = unique[i] ?? 0;
    const to = unique[i + 1] ?? from;
    if (to - from < 1) continue;
    parts.push(line(PAD + drawW, ey(from), chainX + 1.5, ey(from), 'soft'));
    parts.push(vDim(ey(from), ey(to), chainX, String(to - from)));
  }
  parts.push(line(PAD + drawW, PAD, chainX + 1.5, PAD, 'soft'));

  parts.push(
    line(PAD, ey(0) + 1.5, PAD, ey(0) + 16, 'soft'),
    line(PAD + drawW, ey(0) + 1.5, PAD + drawW, ey(0) + 16, 'soft'),
  );
  parts.push(hDim(PAD, PAD + drawW, ey(0) + 11, String(L)));

  /* Labels. */
  parts.push(
    text(
      ex(L * 0.5),
      ey(mm(top.height) + 150),
      `WORKTOP · ${mm(top.height)} HIGH · ${mm(top.depth)} DEEP`,
      'lbl',
      'text-anchor="middle"',
    ),
  );
  const topShelf = shelf.heights[shelf.heights.length - 1];
  if (topShelf !== undefined) {
    parts.push(
      text(
        ex(L * 0.5),
        ey(mm(topShelf) + 120),
        `${shelf.heights.length} ${shelf.heights.length === 1 ? 'SHELF' : 'SHELVES'} · ${mm(shelf.depth)} DEEP`,
        'lbl',
        'text-anchor="middle"',
      ),
    );
  }
  parts.push(
    text(
      ex((mm(top.startZ) + L) / 2),
      ey(260),
      `KNEE SPACE ${mm(d.kneeSpaceLength)}`,
      'key',
      'text-anchor="middle"',
    ),
  );
  /* The entrance is at z = 0, i.e. the left edge; the caption names it. */
  parts.push(line(PAD - 2.5, ey(0), PAD, ey(0) - 2.5, 'outline'));
  parts.push(line(PAD - 2.5, ey(0), PAD, ey(0) + 2.5, 'outline'));

  parts.push('</svg>');
  return { svg: parts.join(''), scale };
}

/* ------------------------------------------------------ cutting layout */

/**
 * Working scales for the board layouts. A 3.05 m sheet is drawn at 1:50 to fit
 * the sheet's third of a row; a worktop blank at 1:40, where it reads larger.
 */
const BOARD_SCALES = [25, 30, 40, 50, 75, 100] as const;

/** Box one stock's boards have to fit, in paper millimetres. */
export const BOARD_BOX = { width: 122, height: 24 };

/**
 * A cutting layout for one stock: every board it has to buy, with each piece in
 * place and marked as on the cut list. The board is hatched to show the offcut,
 * so the drawing answers "what do I get out of this board" at a glance. Pieces
 * narrower than the type get a leader into the offcut below rather than a
 * squeezed label.
 */
export function boardSvg(plan: BoardPlan): Drawing {
  const boards = plan.nesting.boards;
  const gap = 5;
  const padX = 3.2;
  const padY = 2.2;
  const runLength = boards.reduce((sum, board) => sum + board.length, 0);
  const deepest = Math.max(...boards.map((board) => board.width), 0);
  const scale =
    BOARD_SCALES.find(
      (candidate) =>
        runLength / candidate + gap * (boards.length - 1) + padX * 2 <= BOARD_BOX.width &&
        deepest / candidate + padY * 2 <= BOARD_BOX.height,
    ) ?? 100;

  const boxW = runLength / scale + gap * (boards.length - 1) + padX * 2;
  const boxH = deepest / scale + padY * 2;
  const parts: string[] = [
    svgStart(
      boxW,
      boxH,
      `${plan.label} cutting layout on ${plan.count} board${plan.count === 1 ? '' : 's'}`,
    ),
    defs('board'),
    styles('board'),
  ];

  let left = padX;
  for (const [index, board] of boards.entries()) {
    const w = board.length / scale;
    const h = board.width / scale;
    parts.push(rect(left, padY, w, h, 'board-paper'));

    const leaders: string[] = [];
    for (const piece of board.pieces) {
      const x = left + piece.x / scale;
      const y = padY + piece.y / scale;
      const pw = piece.length / scale;
      const ph = piece.width / scale;
      parts.push(rect(x, y, pw, ph, plan.stock));
      if (ph >= 3.4 && pw >= 4.5) {
        parts.push(text(x + pw / 2, y + ph / 2 + 1.15, piece.mark, 'board-mark'));
      } else if (padY + h - (y + ph) >= 5) {
        /* Strip too thin for type: lead down from its end into the offcut. */
        const markX = x + pw - 1;
        const markY = y + ph + Math.min((padY + h - (y + ph)) * 0.55, 7);
        leaders.push(line(markX, y + ph, markX, markY - 1.4, 'board-lead'));
        leaders.push(text(markX, markY, piece.mark, 'board-mark'));
      }
    }
    /* Leaders go over every piece, so one from an upper row stays visible. */
    parts.push(...leaders);
    parts.push(rect(left, padY, w, h, 'board-edge'));
    if (boards.length > 1) {
      parts.push(text(left + 1, padY + h - 1, String(index + 1), 'board-note'));
    }
    left += w + gap;
  }

  parts.push('</svg>');
  return { svg: parts.join(''), scale };
}
