/**
 * A keyboard-first command palette: the same actions the panel exposes, but
 * discoverable by typing. Filtering is a pure function so it can be tested
 * without a DOM; the widget itself only owns focus, selection and rendering.
 */

export interface PaletteAction {
  id: string;
  label: string;
  /** Actions are listed under these headings, in first-seen order. */
  group: string;
  /** Shortcut shown at the right edge, e.g. "B". */
  hint?: string;
  /** Extra words the search should match. */
  keywords?: string;
  /** Right-hand state pill, e.g. "current" or "on". */
  state?: string;
  /** The chosen item is drawn in the accent colour. */
  active?: boolean;
  run: () => void;
}

export interface PaletteOptions {
  /** Read fresh actions every time the palette opens, so labels follow state. */
  getActions: () => PaletteAction[];
  /** Optional button that opens the palette (gets `aria-expanded`). */
  trigger?: HTMLElement | null;
}

export interface Palette {
  open(): void;
  close(): void;
  toggle(): void;
  readonly isOpen: boolean;
}

function required<T extends Element>(root: ParentNode, selector: string): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`Palette element not found: ${selector}`);
  return element;
}

/**
 * Score one action against a query. Every token must appear somewhere; the
 * best matches put the query at the start of the label. Zero means "hide it".
 */
function matchScore(action: PaletteAction, query: string): number {
  const tokens = query.split(/\s+/).filter(Boolean);
  const label = action.label.toLowerCase();
  const keywords = (action.keywords ?? '').toLowerCase();
  const haystack = `${label} ${action.group.toLowerCase()} ${keywords}`;
  if (!tokens.every((token) => haystack.includes(token))) return 0;

  if (label === query) return 100;
  if (label.startsWith(query)) return 80;

  const first = tokens[0] ?? query;
  const atWordStart = label.split(/[^a-z0-9]+/).some((word) => word.startsWith(first));
  if (atWordStart) return 60;
  if (label.includes(query)) return 40;
  if (keywords.includes(query)) return 30;
  return 10;
}

/**
 * Filter and rank actions, keeping the caller's group order. Groups are not
 * mixed: matches are sorted inside their own group, so the list never jumps
 * between headers while the query is refined.
 */
export function rankActions(actions: readonly PaletteAction[], query: string): PaletteAction[] {
  const normalised = query.trim().toLowerCase();
  if (normalised === '') return [...actions];

  const groups = new Map<string, { action: PaletteAction; score: number; index: number }[]>();
  actions.forEach((action, index) => {
    const score = matchScore(action, normalised);
    if (score === 0) return;
    const bucket = groups.get(action.group) ?? [];
    bucket.push({ action, score, index });
    groups.set(action.group, bucket);
  });

  const ranked: PaletteAction[] = [];
  for (const bucket of groups.values()) {
    bucket.sort((a, b) => b.score - a.score || a.index - b.index);
    ranked.push(...bucket.map((entry) => entry.action));
  }
  return ranked;
}

export function createPalette(root: HTMLElement, { getActions, trigger }: PaletteOptions): Palette {
  const input = required<HTMLInputElement>(root, '#paletteInput');
  const list = required<HTMLElement>(root, '#paletteList');
  const empty = required<HTMLElement>(root, '#paletteEmpty');

  let open = false;
  let items: PaletteAction[] = [];
  let active = 0;
  let lastFocus: HTMLElement | null = null;

  function render(): void {
    items = rankActions(getActions(), input.value);
    if (active > items.length - 1) active = Math.max(0, items.length - 1);

    list.innerHTML = '';
    let group = '';
    items.forEach((action, index) => {
      if (action.group !== group) {
        group = action.group;
        const header = document.createElement('li');
        header.className = 'pal-group';
        header.setAttribute('role', 'presentation');
        header.textContent = group;
        list.append(header);
      }

      const option = document.createElement('li');
      option.className = 'pal-item';
      option.id = `pal-${index}`;
      option.dataset.index = String(index);
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', String(index === active));
      if (action.active) option.dataset.current = 'true';

      const label = document.createElement('span');
      label.className = 'pal-label';
      label.textContent = action.label;
      option.append(label);

      if (action.state) {
        const state = document.createElement('span');
        state.className = 'pal-state';
        state.dataset.value = action.state;
        state.textContent = action.state;
        option.append(state);
      }

      if (action.hint) {
        const hint = document.createElement('kbd');
        hint.className = 'pal-hint';
        hint.textContent = action.hint;
        option.append(hint);
      }

      list.append(option);
    });

    empty.hidden = items.length > 0;
    input.setAttribute('aria-activedescendant', items.length > 0 ? `pal-${active}` : '');
    list.querySelector<HTMLElement>(`#pal-${active}`)?.scrollIntoView({ block: 'nearest' });
    updateFade();
  }

  /** The list is a scroll area; fade its closing row while more commands wait. */
  function updateFade(): void {
    list.dataset.atEnd = String(list.scrollTop + list.clientHeight >= list.scrollHeight - 2);
  }

  function setActive(next: number): void {
    if (items.length === 0) return;
    active = (next + items.length) % items.length;
    for (const option of list.querySelectorAll<HTMLElement>('.pal-item')) {
      option.setAttribute('aria-selected', String(option.dataset.index === String(active)));
    }
    input.setAttribute('aria-activedescendant', `pal-${active}`);
    list.querySelector<HTMLElement>(`#pal-${active}`)?.scrollIntoView({ block: 'nearest' });
    updateFade();
  }

  function close(): void {
    if (!open) return;
    open = false;
    root.hidden = true;
    document.body.classList.remove('palette-open');
    trigger?.setAttribute('aria-expanded', 'false');
    lastFocus?.focus({ preventScroll: true });
    lastFocus = null;
  }

  function run(index: number): void {
    const action = items[index];
    if (!action) return;
    close();
    action.run();
  }

  function openPalette(): void {
    if (open) return;
    open = true;
    lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    root.hidden = false;
    document.body.classList.add('palette-open');
    trigger?.setAttribute('aria-expanded', 'true');
    input.value = '';
    active = 0;
    render();
    input.focus({ preventScroll: true });
  }

  input.addEventListener('input', () => {
    active = 0;
    render();
  });

  root.addEventListener('keydown', (event) => {
    if (!open) return;
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        setActive(active + 1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        setActive(active - 1);
        break;
      case 'Home':
        event.preventDefault();
        setActive(0);
        break;
      case 'End':
        event.preventDefault();
        setActive(items.length - 1);
        break;
      case 'Enter':
        event.preventDefault();
        run(active);
        break;
      case 'Escape':
        event.preventDefault();
        close();
        break;
      case 'Tab':
        /* The field keeps focus; arrows are the navigation. */
        event.preventDefault();
        break;
      default:
        return;
    }
    event.stopPropagation();
  });

  list.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const item = target.closest<HTMLElement>('.pal-item');
    if (!item) return;
    const index = Number(item.dataset.index);
    if (Number.isInteger(index)) run(index);
  });

  list.addEventListener('scroll', updateFade, { passive: true });

  list.addEventListener('pointerover', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const item = target.closest<HTMLElement>('.pal-item');
    if (!item) return;
    const index = Number(item.dataset.index);
    if (Number.isInteger(index) && index !== active) setActive(index);
  });

  /* The dark surround dismisses it; the panel itself stays put. */
  root.addEventListener('pointerdown', (event) => {
    if (event.target === root) close();
  });

  trigger?.addEventListener('click', () => {
    if (open) close();
    else openPalette();
  });

  return {
    open: openPalette,
    close,
    toggle() {
      if (open) close();
      else openPalette();
    },
    get isOpen() {
      return open;
    },
  };
}
