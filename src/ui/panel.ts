import {
  DEFAULT_SPEC,
  PRESET_LABELS,
  PRESETS,
  SPEC_LIMITS,
  isPresetId,
  presetFor,
  type PresetId,
} from '../config/defaults';
import { cm } from '../core/math';
import { buildChecks } from '../model/checks';
import { derive } from '../model/derive';
import type { Check, Spec, SpecAdjustment, ViewId, ViewState } from '../types';

export interface PanelState {
  spec: Spec;
  ui: ViewState;
  /** Values the model had to change on the way in; shown next to the field. */
  adjustments: SpecAdjustment[];
}

export interface PanelCallbacks {
  onSpecChange(spec: Spec): void;
  onViewChange(view: ViewId): void;
  onToggle(key: 'dims' | 'contents' | 'cutaway' | 'ceiling', value: boolean): void;
  onResetView(): void;
  onResetAll(): void;
  onSave(): void;
  onBuildSheet(): void;
  /** Replace the measurements with one of the named starting points. */
  onPreset(id: PresetId): void;
  /** Start or stop the guided tour. */
  onTour(): void;
  /** Copy the current share link; resolves false when the browser refused. */
  onShare(): Promise<boolean>;
}

export interface Panel {
  sync(state: PanelState): void;
  /** Reflect the tour's state on the play/stop button. */
  syncTour(running: boolean): void;
  /** Copy the share link and show the outcome on the button itself. */
  share(): Promise<void>;
}

type EditableKey = keyof typeof SPEC_LIMITS;

const ROW_KEYS: readonly EditableKey[] = [
  'width',
  'length',
  'height',
  'worktopHeight',
  'worktopDepth',
];

const SLIDER_IDS: Record<EditableKey, string> = {
  width: 'sW',
  length: 'sL',
  height: 'sH',
  worktopHeight: 'sTH',
  worktopDepth: 'sTD',
};

const NUMBER_IDS: Record<EditableKey, string> = {
  width: 'nW',
  length: 'nL',
  height: 'nH',
  worktopHeight: 'nTH',
  worktopDepth: 'nTD',
};

const TOGGLES = [
  { id: 'tDims', key: 'dims' },
  { id: 'tItems', key: 'contents' },
  { id: 'tCut', key: 'cutaway' },
  { id: 'tCeil', key: 'ceiling' },
] as const;

const RESET_LABEL = 'Reset to the defaults';
const RESET_CONFIRM = 'Click again to reset';
const RESET_WINDOW_MS = 4000;
const SHARE_LABEL = 'Share link';
const SHARE_COPIED = 'Link copied';
const SHARE_FAILED = 'Copy failed';
const SHARE_FEEDBACK_MS = 1500;
const SHARE_TITLE = 'Copy a link to this view and these dimensions';
const SHARE_FAILED_TITLE =
  'The browser blocked the clipboard — select the address bar and copy the link.';

function required<T extends Element>(root: ParentNode, selector: string): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`Panel element not found: ${selector}`);
  return element;
}

/** True when any measurement differs from the defaults. */
function differsFromDefaults(spec: Spec): boolean {
  return (Object.keys(DEFAULT_SPEC) as (keyof Spec)[]).some(
    (key) => Math.abs(spec[key] - DEFAULT_SPEC[key]) > 1e-9,
  );
}

function renderCheck(check: Check): string {
  const mark = check.state === 'ok' ? '✓' : '!';
  const note = check.note ? `<span class="check-note">${check.note}</span>` : '';
  return `<li class="check" data-id="${check.id}" data-state="${check.state}">
    <span class="check-mark" aria-hidden="true">${mark}</span>
    <span class="check-label">${check.label}</span>
    <span class="check-value">${check.value}</span>
    ${note}
  </li>`;
}

export function createPanel(root: HTMLElement, callbacks: PanelCallbacks): Panel {
  let current: PanelState | null = null;
  let lastChecks = '';
  let lastSpec = '';

  const panelBody = required<HTMLElement>(root, '#panelBody');
  const panelToggle = required<HTMLButtonElement>(root, '#panelToggle');
  const viewButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('.views button'));
  const checkList = required<HTMLElement>(root, '#checks');
  const verdictLine = required<HTMLElement>(root, '#verdict');
  const summaryLine = required<HTMLElement>(root, '#summary');
  const specList = required<HTMLElement>(root, '#spec');
  const resetAll = required<HTMLButtonElement>(root, '#resetAll');

  /* -- collapse ------------------------------------------------------- */
  const COLLAPSED_KEY = 'cellar-storage:panel-collapsed:v1';

  function readCollapsed(): boolean {
    try {
      return localStorage.getItem(COLLAPSED_KEY) === '1';
    } catch {
      return false;
    }
  }

  function applyCollapsed(collapsed: boolean): void {
    root.classList.toggle('collapsed', collapsed);
    panelBody.hidden = collapsed;
    panelToggle.setAttribute('aria-expanded', String(!collapsed));
    panelToggle.setAttribute('aria-label', collapsed ? 'Show controls' : 'Hide controls');
    panelToggle.title = collapsed ? 'Show controls' : 'Hide controls';
    try {
      localStorage.setItem(COLLAPSED_KEY, collapsed ? '1' : '0');
    } catch {
      /* Storage unavailable: the collapse still works for this visit. */
    }
  }

  panelToggle.addEventListener('click', () => {
    applyCollapsed(!root.classList.contains('collapsed'));
  });
  /* Restore the last arrangement, so a presenter stays uncluttered on reload. */
  if (readCollapsed()) applyCollapsed(true);

  /* -- fullscreen ----------------------------------------------------- */
  const fullToggle = required<HTMLButtonElement>(root, '#fullToggle');

  function syncFullToggle(): void {
    const active = document.fullscreenElement !== null;
    fullToggle.setAttribute('aria-pressed', String(active));
    fullToggle.setAttribute('aria-label', active ? 'Exit fullscreen' : 'Enter fullscreen');
    fullToggle.title = active ? 'Exit fullscreen' : 'Present the room fullscreen';
  }

  fullToggle.addEventListener('click', () => {
    try {
      const pending = document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen();
      void pending.catch(() => undefined);
    } catch {
      /* Fullscreen refused (permissions, framing): the room stays as it was. */
    }
  });
  document.addEventListener('fullscreenchange', syncFullToggle);
  syncFullToggle();

  /* -- guided tour ----------------------------------------------------- */
  const tourToggle = required<HTMLButtonElement>(root, '#tourToggle');

  function syncTour(running: boolean): void {
    tourToggle.setAttribute('aria-pressed', String(running));
    tourToggle.setAttribute(
      'aria-label',
      running ? 'Stop the guided tour' : 'Play the guided tour',
    );
    tourToggle.title = running ? 'Stop the guided tour (Esc)' : 'Play the guided tour (T)';
  }

  tourToggle.addEventListener('click', () => callbacks.onTour());
  syncTour(false);

  /* -- measurements: slider for feel, number field for the tape measure */
  const rows = ROW_KEYS.map((key) => {
    const slider = required<HTMLInputElement>(root, `#${SLIDER_IDS[key]}`);
    const number = required<HTMLInputElement>(root, `#${NUMBER_IDS[key]}`);
    const note = required<HTMLElement>(root, `[data-adjust="${key}"]`);
    const [min, max] = SPEC_LIMITS[key];

    for (const input of [slider, number]) {
      input.min = String(cm(min));
      input.max = String(cm(max));
      input.step = '1';
    }

    function commit(metres: number): void {
      if (!current) return;
      const spec: Spec = { ...current.spec };
      spec[key] = metres;
      callbacks.onSpecChange(spec);
    }

    slider.addEventListener('input', () => {
      const value = Number(slider.value);
      if (Number.isFinite(value)) commit(value / 100);
    });

    number.addEventListener('input', () => {
      if (number.value.trim() === '') return;
      const value = Number(number.value);
      if (Number.isFinite(value)) commit(value / 100);
    });

    /* Enter and blur hand the field back to the model, which may have clamped. */
    number.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') number.blur();
    });
    number.addEventListener('blur', () => {
      if (current) number.value = String(cm(current.spec[key]));
    });

    return { key, slider, number, note, min: cm(min), max: cm(max) };
  });

  /* -- views and toggles ---------------------------------------------- */
  for (const button of viewButtons) {
    button.addEventListener('click', () => {
      const view = button.dataset.view;
      if (view === 'iso' || view === 'plan' || view === 'entry' || view === 'left') {
        callbacks.onViewChange(view);
      }
    });
  }

  const toggleInputs = TOGGLES.map((toggle) => ({
    ...toggle,
    input: required<HTMLInputElement>(root, `#${toggle.id}`),
  }));

  for (const toggle of toggleInputs) {
    toggle.input.addEventListener('change', () =>
      callbacks.onToggle(toggle.key, toggle.input.checked),
    );
  }

  /* -- presets --------------------------------------------------------- */
  const presetSelect = required<HTMLSelectElement>(root, '#preset');

  for (const id of Object.keys(PRESETS) as PresetId[]) {
    const option = document.createElement('option');
    option.value = id;
    option.textContent = PRESET_LABELS[id];
    presetSelect.append(option);
  }
  const customOption = document.createElement('option');
  customOption.value = 'custom';
  customOption.textContent = 'Custom';
  customOption.disabled = true;
  presetSelect.append(customOption);

  presetSelect.addEventListener('change', () => {
    if (isPresetId(presetSelect.value)) callbacks.onPreset(presetSelect.value);
  });

  /* -- actions -------------------------------------------------------- */
  required<HTMLButtonElement>(root, '#reset').addEventListener('click', () =>
    callbacks.onResetView(),
  );
  required<HTMLButtonElement>(root, '#save').addEventListener('click', () => callbacks.onSave());
  required<HTMLButtonElement>(root, '#buildSheet').addEventListener('click', () =>
    callbacks.onBuildSheet(),
  );

  /* -- share: copy now, then say what happened for a moment ------------- */
  const shareButton = required<HTMLButtonElement>(root, '#share');
  const shareLabel = required<HTMLElement>(root, '#shareLabel');
  let shareTimer: number | undefined;
  let shareAttempt = 0;

  function showShare(state: 'idle' | 'copied' | 'failed'): void {
    if (shareTimer !== undefined) window.clearTimeout(shareTimer);
    shareTimer = undefined;
    shareButton.dataset.state = state;
    shareLabel.textContent =
      state === 'copied' ? SHARE_COPIED : state === 'failed' ? SHARE_FAILED : SHARE_LABEL;
    shareButton.title = state === 'failed' ? SHARE_FAILED_TITLE : SHARE_TITLE;
    if (state === 'idle') return;
    shareTimer = window.setTimeout(() => showShare('idle'), SHARE_FEEDBACK_MS);
  }

  showShare('idle');

  async function shareNow(): Promise<void> {
    const attempt = ++shareAttempt;
    try {
      const copied = await callbacks.onShare();
      /* A second click owns the feedback; the first result is already stale. */
      if (attempt === shareAttempt) showShare(copied ? 'copied' : 'failed');
    } catch {
      if (attempt === shareAttempt) showShare('failed');
    }
  }

  shareButton.addEventListener('click', () => {
    void shareNow();
  });

  /* Discarding the user's measurements takes two clicks, 4 s apart. */
  let armed = false;
  let confirmTimer: number | undefined;

  function disarm(): void {
    armed = false;
    resetAll.classList.remove('armed');
    resetAll.textContent = RESET_LABEL;
    if (confirmTimer !== undefined) window.clearTimeout(confirmTimer);
    confirmTimer = undefined;
  }

  resetAll.addEventListener('click', () => {
    if (!armed) {
      armed = true;
      resetAll.classList.add('armed');
      resetAll.textContent = RESET_CONFIRM;
      confirmTimer = window.setTimeout(disarm, RESET_WINDOW_MS);
      return;
    }
    disarm();
    callbacks.onResetAll();
  });

  /* -- render --------------------------------------------------------- */
  function sync(state: PanelState): void {
    current = state;
    const { spec, ui, adjustments } = state;
    const d = derive(spec);

    for (const row of rows) {
      const value = String(cm(spec[row.key]));
      /* The filled track mirrors the value, even while this slider is dragged. */
      const filled = Math.min(
        100,
        Math.max(0, ((cm(spec[row.key]) - row.min) / (row.max - row.min)) * 100),
      );
      row.slider.style.setProperty('--fill', `${filled}%`);
      /* Never fight the field the user is typing in. */
      if (document.activeElement !== row.slider && row.slider.value !== value) {
        row.slider.value = value;
      }
      if (document.activeElement !== row.number) row.number.value = value;

      const adjustment = adjustments.find((a) => a.field === row.key);
      row.note.textContent = adjustment
        ? `${cm(adjustment.requested)} → ${cm(adjustment.applied)} cm · ${adjustment.reason}`
        : '';
      row.note.hidden = !adjustment;
    }

    for (const toggle of toggleInputs) {
      toggle.input.checked = ui[toggle.key];
    }

    presetSelect.value = presetFor(spec) ?? 'custom';

    for (const button of viewButtons) {
      const active = button.dataset.view === ui.view;
      button.classList.toggle('on', active);
      button.setAttribute('aria-pressed', String(active));
    }

    /* The headline: how many questions the room fails, before the detail rows. */
    const checksData = buildChecks(d);
    const failing = checksData.filter((entry) => entry.state === 'attention');
    verdictLine.dataset.state = failing.length === 0 ? 'ok' : 'attention';
    verdictLine.textContent =
      failing.length === 0
        ? `${checksData.length} clearances · all pass`
        : `${failing.length} to watch · ${failing.map((entry) => entry.label.toLowerCase()).join(', ')}`;

    summaryLine.textContent = `Room ${cm(spec.width)} × ${cm(spec.length)} × ${cm(spec.height)} cm · worktop ${cm(d.worktop.height)} cm high, ${cm(d.worktop.depth)} cm deep`;

    const checks = checksData.map(renderCheck).join('');
    if (checks !== lastChecks) {
      checkList.innerHTML = checks;
      lastChecks = checks;
    }

    const designRows: [string, string][] = [
      ['Worktop run', `${cm(d.worktop.leftLength)} cm along the left wall`],
      ['Shelves', `${d.shelves.heights.length} above the worktop`],
      ['Door', 'hinged right · opens inward'],
      ['Right wall', 'left blank'],
    ];
    const specHtml = designRows
      .map(([key, value]) => `<div><dt>${key}</dt><dd>${value}</dd></div>`)
      .join('');
    if (specHtml !== lastSpec) {
      specList.innerHTML = specHtml;
      lastSpec = specHtml;
    }

    const diverged = differsFromDefaults(spec);
    if (!diverged) disarm();
    resetAll.hidden = !diverged;
  }

  return { sync, syncTour, share: shareNow };
}
