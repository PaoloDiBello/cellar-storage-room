import { mm } from '../core/math';
import { buildChecks } from '../model/checks';
import { derive } from '../model/derive';
import { STOCK_LABEL, STOCK_SOURCE, buildTakeoff } from '../model/takeoff';
import type { Spec } from '../types';
import { boardSvg, elevationSvg, planSvg } from './drawing';

/**
 * The printable build sheet: a scaled plan, a worktop-wall elevation, the cut
 * list and the clearance verdict, all generated from the same `derive(spec)`
 * the 3D view uses. It is an overlay rather than a separate page so the sheet
 * always reflects the model currently on screen.
 */

export interface Sheet {
  /** `preview` is a data URL of the current scene; the sheet carries it as a figure. */
  open(spec: Spec, preview?: string | null): void;
  close(): void;
  toggle(spec: Spec, preview?: string | null): void;
  readonly isOpen: boolean;
}

function required<T extends Element>(root: ParentNode, selector: string): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`Sheet element not found: ${selector}`);
  return element;
}

function render(spec: Spec, preview: string | null): string {
  const d = derive(spec);
  const plan = planSvg(d);
  const elevation = elevationSvg(d);
  const takeoff = buildTakeoff(d);
  const checks = buildChecks(d, 'mm');

  const cutRows = takeoff.items
    .map(
      (item) => `<tr>
        <td class="mark">${item.mark ?? '·'}</td>
        <th scope="row">${item.label} <small>${STOCK_LABEL[item.stock]}</small></th>
        <td class="size">${item.length} × ${item.width} × ${item.thickness}</td>
        <td class="qty">${item.qty}</td>
      </tr>`,
    )
    .join('');

  const boardFigures = takeoff.boards
    .map((plan) => {
      const layout = boardSvg(plan);
      const { length, width } = plan.nesting.size;
      return `<figure class="board-figure">
        ${layout.svg}
        <figcaption><span>${plan.label}</span><span>${plan.count} × ${length} × ${width}</span></figcaption>
        <p class="board-meta"><span>${plan.marks.join(' ')} · ${Math.round(plan.nesting.wasteFraction * 100)}% offcut</span><span>1:${layout.scale}</span></p>
      </figure>`;
    })
    .join('');

  const checkRows = checks
    .map(
      (check) =>
        `<li data-state="${check.state}"><span>${check.label}</span><b>${check.value}</b></li>`,
    )
    .join('');

  const noteRows = takeoff.notes.map((note) => `<li>${note}</li>`).join('');
  const stepRows = takeoff.assembly.map((step) => `<li>${step}</li>`).join('');

  const area = (value: number): string => `${value.toFixed(2)} m²`;

  return `<header class="sheet-head">
    <div class="sheet-title">
      <p class="sheet-kicker">Cellar storage · design study</p>
      <h2 id="sheetTitle">Build sheet</h2>
      <p class="sheet-sub">Mitred L-shaped worktop, two shelves with the top one round the corner, and an inward-opening door</p>
    </div>
    <dl class="sheet-meta">
      <div><dt>Room</dt><dd>${mm(d.spec.width)} × ${mm(d.spec.length)} × ${mm(d.spec.height)}</dd></div>
      <div><dt>Worktop</dt><dd>${mm(d.worktop.height)} high · ${mm(d.worktop.depth)} deep</dd></div>
      <div><dt>Door</dt><dd>${mm(d.door.width)} × ${mm(d.door.height)} · hinged right</dd></div>
      <div><dt>Sheet</dt><dd>CS-01 · Rev A · dimensions in mm</dd></div>
    </dl>
  </header>

  <div class="sheet-views">
    <figure class="sheet-figure">
      ${plan.svg}
      <figcaption><span>01 · Plan</span><span>1:${plan.scale}</span></figcaption>
    </figure>
    <figure class="sheet-figure">
      ${elevation.svg}
      <figcaption><span>02 · Worktop wall, entrance at the left</span><span>1:${elevation.scale}</span></figcaption>
    </figure>
    ${
      preview
        ? `<figure class="sheet-shot">
        <img src="${preview}" alt="Isometric render of the room as modelled">
        <figcaption><span>03 · As modelled</span><span>iso</span></figcaption>
      </figure>`
        : ''
    }
  </div>

  <section class="sheet-block sheet-boards">
    <h3>Cutting layout <span>4 mm kerf · grain along the length · hatching is offcut</span></h3>
    <div class="board-row">${boardFigures}</div>
    <p class="sheet-basis">${STOCK_SOURCE.basis}</p>
  </section>

  <div class="sheet-lower">
    <section class="sheet-block">
      <h3>Cut list <span>length × width × thickness</span></h3>
      <table class="cut-list">
        <thead><tr><th scope="col">Mark</th><th scope="col">Item</th><th scope="col">L × W × T (mm)</th><th scope="col">Qty</th></tr></thead>
        <tbody>${cutRows}</tbody>
      </table>
      <p class="sheet-total">
        <span>${area(takeoff.areas.worktop)} worktop · ${area(takeoff.areas.shelf)} shelves</span>
        <span>${takeoff.boardCount} board${takeoff.boardCount === 1 ? '' : 's'} · ${area(takeoff.boardArea)} · offcut ${Math.round(takeoff.wasteFraction * 100)}%</span>
        <span>Longest piece ${takeoff.longestPiece} mm</span>
      </p>
    </section>

    <section class="sheet-block">
      <h3>Clearances</h3>
      <ul class="sheet-checks">${checkRows}</ul>
      <h3>Assembly</h3>
      <ol class="sheet-steps">${stepRows}</ol>
    </section>

    <section class="sheet-block">
      <h3>Notes</h3>
      <ul class="sheet-notes">${noteRows}</ul>
    </section>
  </div>

  <footer class="sheet-foot">
    <span>Every number derives from the live model — change a measurement and the sheet follows.</span>
    <span>Check all site dimensions before cutting.</span>
  </footer>`;
}

export function createSheet(root: HTMLElement): Sheet {
  const viewport = required<HTMLElement>(root, '#sheetViewport');
  const stage = required<HTMLElement>(root, '#sheetStage');
  const paper = required<HTMLElement>(root, '#sheet');
  const closeButton = required<HTMLButtonElement>(root, '#sheetClose');
  const printButton = required<HTMLButtonElement>(root, '#sheetPrint');

  let open = false;
  let lastFocus: HTMLElement | null = null;

  /** Scale the A3 sheet down until it fits the viewport; never enlarge it. */
  function fit(): void {
    if (!open) return;
    const width = paper.offsetWidth;
    const height = paper.offsetHeight;
    if (width === 0 || height === 0) return;
    const availableW = Math.max(240, viewport.clientWidth - 28);
    const availableH = Math.max(240, viewport.clientHeight - 28);
    /* Below ~0.42 the sheet stops being readable; scroll instead. */
    const scale = Math.max(0.42, Math.min(1, availableW / width, availableH / height));
    stage.style.width = `${Math.round(width * scale)}px`;
    stage.style.height = `${Math.round(height * scale)}px`;
    paper.style.transform = `scale(${scale})`;
    paper.style.transformOrigin = 'top left';
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== 'Tab') return;

    /* Keep focus inside the sheet while it is modal. */
    const focusable = Array.from(
      root.querySelectorAll<HTMLElement>('button:not([disabled])'),
    ).filter((element) => !element.hidden);
    const first = focusable[0];
    const last = focusable.at(-1);
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function openSheet(spec: Spec, preview: string | null = null): void {
    if (!open)
      lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    paper.innerHTML = render(spec, preview);
    root.hidden = false;
    open = true;
    document.body.classList.add('sheet-open');
    window.addEventListener('resize', fit);
    root.addEventListener('keydown', onKeyDown);
    fit();
    closeButton.focus();
  }

  function close(): void {
    open = false;
    root.hidden = true;
    root.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('resize', fit);
    document.body.classList.remove('sheet-open');
    paper.innerHTML = '';
    paper.style.transform = '';
    stage.style.width = '';
    stage.style.height = '';
    lastFocus?.focus();
    lastFocus = null;
  }

  closeButton.addEventListener('click', close);
  printButton.addEventListener('click', () => window.print());
  /* Clicking the dark surround dismisses the sheet; the sheet itself does not. */
  viewport.addEventListener('click', (event) => {
    if (event.target === viewport) close();
  });

  return {
    open: openSheet,
    close,
    toggle(spec, preview = null) {
      if (open) close();
      else openSheet(spec, preview);
    },
    get isOpen() {
      return open;
    },
  };
}
