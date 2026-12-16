import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  DEFAULT_SPEC,
  DEFAULT_VIEW,
  STORAGE_KEY,
  VIEW_IDS,
  isViewId,
  sanitizeUi,
} from './config/defaults';
import { VIEW_DEFS, cameraFor, type CameraPose } from './config/views';
import { createStore, type Store } from './core/store';
import { buildShareUrl, SHARE_SPEC_KEYS } from './core/share';
import { easeInOutCubic } from './core/math';
import { disposeGeometries } from './core/dispose';
import { derive, sanitizeWithReport } from './model/derive';
import { buildScene, type SceneParts } from './model/build';
import { createMaterials, type Materials } from './render/materials';
import { createTextures, type TextureSet } from './render/textures';
import { createRoomEnvironment, type RoomEnvironment } from './render/environment';
import { createLighting, type Lighting } from './render/lighting';
import { LabelLayer } from './render/labels';
import { createPanel, type PanelState } from './ui/panel';
import { createSheet } from './ui/sheet';
import { copyText } from './ui/clipboard';
import { createPalette, type Palette, type PaletteAction } from './ui/palette';
import { createToasts } from './ui/toast';
import { createTour, type Tour, type TourStep } from './ui/tour';
import type { Spec, ViewId, ViewState } from './types';

export type AppState = PanelState;

export interface AppOptions {
  canvas: HTMLCanvasElement;
  labelsHost: HTMLElement;
  panelRoot: HTMLElement;
  sheetRoot: HTMLElement;
  paletteRoot: HTMLElement;
  tourRoot: HTMLElement;
  toastRoot: HTMLElement;
}

export interface App {
  readonly store: Store<AppState>;
  setView(view: ViewId, animate?: boolean): void;
  resetView(): void;
  /** Return every measurement and view toggle to the hand-drawn plan. */
  resetAll(): void;
  savePng(): void;
  /** Copy a link to the current view and dimensions; false if the browser refused. */
  shareLink(): Promise<boolean>;
  /** Start or stop the guided tour. */
  toggleTour(): void;
  destroy(): void;
}

/* ------------------------------------------------------------------ state */

interface StoredState {
  spec?: Partial<Spec>;
  ui?: Partial<ViewState>;
}

function readStoredState(): StoredState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return {};
    const record = parsed as Record<string, unknown>;
    const spec = record.spec;
    const ui = record.ui;
    return {
      spec: typeof spec === 'object' && spec !== null ? spec : undefined,
      ui: typeof ui === 'object' && ui !== null ? ui : undefined,
    };
  } catch {
    /* Private mode or corrupt payload: fall back to defaults. */
    return {};
  }
}

function readUrlState(base: AppState): AppState {
  const params = new URLSearchParams(location.search);
  const requested: Spec = { ...base.spec };

  for (const [param, key] of Object.entries(SHARE_SPEC_KEYS)) {
    const raw = params.get(param);
    if (raw === null) continue;
    const value = Number(raw);
    if (Number.isFinite(value)) requested[key] = value / 100;
  }

  const ui: ViewState = { ...base.ui };
  const view = params.get('view');
  if (isViewId(view)) {
    ui.view = view;
    /* A view in the URL means "show me this view as designed", so reset the
       wall/ceiling toggles to that view's defaults. */
    ui.cutaway = VIEW_DEFS[view].cutaway;
    ui.ceiling = VIEW_DEFS[view].ceiling;
  }
  const { spec, adjustments } = sanitizeWithReport(requested);
  return { spec, ui: sanitizeUi(ui), adjustments };
}

function initialState(): AppState {
  const stored = readStoredState();
  const base: AppState = {
    spec: sanitizeWithReport(stored.spec ?? DEFAULT_SPEC).spec,
    ui: sanitizeUi(stored.ui ?? DEFAULT_VIEW),
    adjustments: [],
  };
  return readUrlState(base);
}

/* ------------------------------------------------------------------- app */

interface CameraTween {
  fromPosition: THREE.Vector3;
  fromTarget: THREE.Vector3;
  fromFov: number;
  to: CameraPose;
  start: number;
  duration: number;
}

export function createApp({
  canvas,
  labelsHost,
  panelRoot,
  sheetRoot,
  paletteRoot,
  tourRoot,
  toastRoot,
}: AppOptions): App {
  const store = createStore<AppState>(initialState());
  const sheet = createSheet(sheetRoot);
  const toasts = createToasts(toastRoot);

  /* -- renderer ------------------------------------------------------- */
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#14171b');

  /* A photographed room to reflect: chrome, gloss laminate and satin paint
     all need one, or they read as flat swatches. */
  const environment: RoomEnvironment = createRoomEnvironment(renderer);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.56;

  const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 200);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.075;
  controls.minDistance = 0.5;
  controls.maxDistance = 16;
  controls.maxPolarAngle = Math.PI * 0.502;

  /* -- shared assets -------------------------------------------------- */
  const textures: TextureSet = createTextures();
  const mats: Materials = createMaterials(textures);
  const lighting: Lighting = createLighting(scene);
  const labelLayer = new LabelLayer(labelsHost);

  let parts: SceneParts | null = null;
  let tween: CameraTween | null = null;
  let animateNextView = true;

  /* Rendering is on demand: a frame is drawn for a change, never in a
     permanent loop. On software WebGL a 60 Hz loop blocks the main thread
     for most of every second; idle rooms should cost nothing. */
  let frame: number | undefined;
  let renderCount = 0;
  let contextLost = false;

  function scheduleFrame(): void {
    if (frame !== undefined || contextLost) return;
    frame = window.requestAnimationFrame(drawFrame);
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const scratchPosition = new THREE.Vector3();
  const scratchTarget = new THREE.Vector3();

  /* -- camera --------------------------------------------------------- */
  function poseFor(view: ViewId, spec: Spec): CameraPose {
    const aspect =
      canvas.clientWidth > 0 && canvas.clientHeight > 0
        ? canvas.clientWidth / canvas.clientHeight
        : 16 / 9;
    return cameraFor(view, derive(spec), aspect);
  }

  function applyPose(pose: CameraPose): void {
    /* Drain any residual orbit inertia first: with damping on, the next
       `update()` would add the leftover drag delta on top of the new pose. */
    const damping = controls.enableDamping;
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = damping;
    camera.position.set(...pose.position);
    controls.target.set(...pose.target);
    camera.up.set(...pose.up);
    camera.fov = pose.fov;
    camera.updateProjectionMatrix();
    controls.update();
    scheduleFrame();
  }

  function moveTo(pose: CameraPose, animate: boolean, duration = 620): void {
    if (!animate || reducedMotion.matches) {
      tween = null;
      applyPose(pose);
      return;
    }
    camera.up.set(...pose.up);
    tween = {
      fromPosition: camera.position.clone(),
      fromTarget: controls.target.clone(),
      fromFov: camera.fov,
      to: pose,
      start: performance.now(),
      duration,
    };
    scheduleFrame();
  }

  function stepTween(now: number): void {
    if (!tween) return;
    const progress = Math.min(1, (now - tween.start) / tween.duration);
    const eased = easeInOutCubic(progress);
    scratchPosition.set(...tween.to.position);
    scratchTarget.set(...tween.to.target);
    camera.position.lerpVectors(tween.fromPosition, scratchPosition, eased);
    controls.target.lerpVectors(tween.fromTarget, scratchTarget, eased);
    camera.fov = tween.fromFov + (tween.to.fov - tween.fromFov) * eased;
    camera.updateProjectionMatrix();
    if (progress >= 1) tween = null;
  }

  /* -- scene ---------------------------------------------------------- */
  function rebuild(state: AppState): void {
    const d = derive(state.spec);
    if (parts) {
      scene.remove(parts.root);
      disposeGeometries(parts.root);
    }
    parts = buildScene({ spec: d.spec, d, mats });
    scene.add(parts.root);
    lighting.place(d);
    labelLayer.set(parts.labels);
    applyVisibility(state);
  }

  function applyVisibility(state: AppState): void {
    if (!parts) return;
    const { ui } = state;
    const def = VIEW_DEFS[ui.view];
    const rightMode = ui.cutaway ? def.rightWall : 'solid';

    parts.entranceWall.visible = !ui.cutaway;
    /* Only the entrance view stands outside, so only it needs the corridor. */
    parts.corridor.visible = ui.view === 'entry' && !ui.cutaway;
    parts.door.visible = ui.view !== 'left';
    /* The swing arc is a drawing annotation, so it belongs to the plan. */
    parts.doorSwing.visible = ui.view === 'plan';
    parts.rightWall.visible = rightMode !== 'hidden';
    parts.rightWall.material = rightMode === 'ghost' ? mats.wallGhost : mats.wall;
    parts.ceiling.visible = ui.ceiling;
    parts.socket.visible = ui.view !== 'left';
    parts.items.visible = ui.contents;
    /* The ladder is part of the room's contents, so it goes with them. */
    parts.ladder.visible = ui.contents && ui.view !== 'left' && ui.view !== 'plan';
    parts.dimensions.group.visible = ui.dims;
    parts.dimensions.elevation.visible = ui.dims && ui.view !== 'plan';
    parts.dimensions.plan.visible = ui.dims && ui.view === 'plan';
    labelLayer.setVisible(ui.dims);
  }

  /* -- persistence ---------------------------------------------------- */
  let urlTimer: number | undefined;

  function writeUrl(state: AppState): void {
    try {
      history.replaceState(null, '', buildShareUrl(location.href, state.spec, state.ui.view));
    } catch {
      /* Some browsers forbid history.replaceState on file:// — the app still works. */
    }
  }

  function persist(state: AppState): void {
    try {
      /* Only the inputs are worth keeping; adjustments are derived on load. */
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ spec: state.spec, ui: state.ui }));
    } catch {
      /* Storage may be unavailable; the in-memory state is still authoritative. */
    }
    if (urlTimer !== undefined) return;
    urlTimer = window.setTimeout(() => {
      urlTimer = undefined;
      writeUrl(store.get());
    }, 400);
  }

  /* -- actions -------------------------------------------------------- */
  function setView(view: ViewId, animate = true): void {
    animateNextView = animate;
    const ui = store.get().ui;
    const def = VIEW_DEFS[view];
    store.set({ ui: { ...ui, view, cutaway: def.cutaway, ceiling: def.ceiling } });
  }

  function resetView(): void {
    moveTo(poseFor(store.get().ui.view, store.get().spec), true);
  }

  /** Every spec edit goes through here so a clamp is reported, never silent. */
  function applySpec(next: Spec): void {
    const { spec, adjustments } = sanitizeWithReport(next);
    store.set({ spec, adjustments });
  }

  /** Back to the hand-drawn plan: measurements and view toggles both. */
  function resetAll(): void {
    applySpec(DEFAULT_SPEC);
    store.set({ ui: { ...DEFAULT_VIEW } });
    toasts.show('Back to the hand-drawn plan');
  }

  /**
   * One iso frame for the build sheet. A sheet with no picture of the thing is
   * a spreadsheet, so the deliverable carries a render of the model it
   * describes. Reuses the live canvas: render iso, capture it, put it back.
   */
  function capturePreview(): string | null {
    if (!parts) return null;
    const state = store.get();
    const previous = {
      position: camera.position.clone(),
      target: controls.target.clone(),
      up: camera.up.clone(),
      fov: camera.fov,
    };
    try {
      applyVisibility({
        ...state,
        ui: {
          ...state.ui,
          view: 'iso',
          cutaway: VIEW_DEFS.iso.cutaway,
          ceiling: VIEW_DEFS.iso.ceiling,
        },
      });
      applyPose(cameraFor('iso', derive(state.spec), camera.aspect));
      labelLayer.setVisible(false);
      renderer.render(scene, camera);
      return canvas.toDataURL('image/jpeg', 0.82);
    } catch {
      return null;
    } finally {
      camera.position.copy(previous.position);
      controls.target.copy(previous.target);
      camera.up.copy(previous.up);
      camera.fov = previous.fov;
      camera.updateProjectionMatrix();
      controls.update();
      applyVisibility(store.get());
      renderer.render(scene, camera);
    }
  }

  function savePng(): void {
    renderer.render(scene, camera);
    const link = document.createElement('a');
    link.download = `cellar-storage-${store.get().ui.view}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    toasts.show('PNG saved');
  }

  /**
   * Copy a link built from the live state, not the (debounced) address bar.
   * The pending write is flushed first so the bar catches up too; if the
   * browser refuses both copy routes, resolve false so the button can say so
   * instead of pretending the link was copied.
   */
  function shareLink(): Promise<boolean> {
    const state = store.get();
    if (urlTimer !== undefined) {
      window.clearTimeout(urlTimer);
      urlTimer = undefined;
    }
    writeUrl(state);
    return copyText(buildShareUrl(location.href, state.spec, state.ui.view));
  }

  function setToggle(key: 'dims' | 'contents' | 'cutaway' | 'ceiling', value: boolean): void {
    const ui: ViewState = { ...store.get().ui };
    if (key === 'dims') ui.dims = value;
    else if (key === 'contents') ui.contents = value;
    else if (key === 'cutaway') ui.cutaway = value;
    else ui.ceiling = value;
    store.set({ ui });
  }

  /* -- panel ---------------------------------------------------------- */
  const panel = createPanel(panelRoot, {
    onSpecChange(next) {
      applySpec(next);
    },
    onViewChange(view) {
      setView(view, true);
    },
    onToggle(key, value) {
      setToggle(key, value);
    },
    onResetView() {
      resetView();
    },
    onResetAll() {
      resetAll();
    },
    onSave() {
      savePng();
    },
    onTour() {
      tour.toggle();
    },
    onShare() {
      return shareLink();
    },
    onBuildSheet() {
      sheet.toggle(store.get().spec, capturePreview());
    },
  });

  /* -- guided tour ----------------------------------------------------- */
  const TOUR_STEPS: readonly TourStep[] = [
    {
      view: 'iso',
      caption:
        'The room as built — an L-shaped worktop, shelves above it, and the things it actually stores.',
    },
    {
      view: 'plan',
      caption:
        'Plan — the footprint, the inward door swing, and the clear walkway past the worktop.',
    },
    {
      view: 'entry',
      caption:
        'From the doorway, looking in — the pier keeps the worktop clear of the opening door.',
    },
    {
      view: 'left',
      caption: 'The left wall — worktop, two shelves above it, and the knee space below.',
    },
  ];

  const tour = createTour(tourRoot, {
    steps: TOUR_STEPS,
    onShow(step) {
      setView(step.view, true);
    },
    onStart() {
      panel.syncTour(true);
    },
    onStop() {
      panel.syncTour(false);
    },
  });

  /* -- commands -------------------------------------------------------- */
  const VIEW_LABELS: Record<ViewId, string> = {
    iso: '3D',
    plan: 'Plan',
    entry: 'Entrance',
    left: 'Left wall',
  };

  function toggleFullscreen(): void {
    try {
      const pending = document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen();
      void pending.catch(() => undefined);
    } catch {
      /* Fullscreen refused (permissions, framing): the room stays as it was. */
    }
  }

  /** The palette is rebuilt on open, so its labels can follow the live state. */
  function paletteActions(): PaletteAction[] {
    const { ui } = store.get();

    const views = VIEW_IDS.map((view, index): PaletteAction => ({
      id: `view-${view}`,
      group: 'Views',
      label: `${VIEW_LABELS[view]} view`,
      hint: String(index + 1),
      keywords: view,
      state: ui.view === view ? 'current' : undefined,
      active: ui.view === view,
      run: () => setView(view, true),
    }));

    const display: PaletteAction[] = [
      {
        id: 'dims',
        group: 'Display',
        label: ui.dims ? 'Hide the dimensions' : 'Show the dimensions',
        hint: 'D',
        state: ui.dims ? 'on' : 'off',
        run: () => setToggle('dims', !ui.dims),
      },
      {
        id: 'contents',
        group: 'Display',
        label: ui.contents ? 'Hide the contents' : 'Show the contents',
        hint: 'I',
        state: ui.contents ? 'on' : 'off',
        run: () => setToggle('contents', !ui.contents),
      },
      {
        id: 'cutaway',
        group: 'Display',
        label: ui.cutaway ? 'Show the near wall' : 'Cut the near wall away',
        hint: 'C',
        state: ui.cutaway ? 'on' : 'off',
        run: () => setToggle('cutaway', !ui.cutaway),
      },
      {
        id: 'ceiling',
        group: 'Display',
        label: ui.ceiling ? 'Hide the ceiling' : 'Show the ceiling',
        hint: 'E',
        state: ui.ceiling ? 'on' : 'off',
        run: () => setToggle('ceiling', !ui.ceiling),
      },
      {
        id: 'tour',
        group: 'Display',
        label: tour.isRunning ? 'Stop the guided tour' : 'Play the guided tour',
        hint: 'T',
        keywords: 'present walkthrough',
        state: tour.isRunning ? 'running' : undefined,
        active: tour.isRunning,
        run: () => tour.toggle(),
      },
      {
        id: 'fullscreen',
        group: 'Display',
        label: document.fullscreenElement ? 'Leave fullscreen' : 'Present fullscreen',
        keywords: 'projection present',
        run: toggleFullscreen,
      },
    ];

    const deliverables: PaletteAction[] = [
      {
        id: 'sheet',
        group: 'Deliverables',
        label: 'Open the build sheet',
        hint: 'B',
        keywords: 'a3 print pdf cut list cutlist',
        run: () => sheet.toggle(store.get().spec, capturePreview()),
      },
      {
        id: 'save',
        group: 'Deliverables',
        label: 'Save a PNG',
        hint: 'S',
        keywords: 'download image export',
        run: savePng,
      },
      {
        id: 'share',
        group: 'Deliverables',
        label: 'Copy a share link',
        hint: 'L',
        keywords: 'url clipboard link',
        run: () => {
          void panel.share();
        },
      },
    ];

    const camera: PaletteAction[] = [
      {
        id: 'reset-view',
        group: 'Camera',
        label: 'Reset the camera',
        hint: 'R',
        keywords: 'frame fit centre',
        run: resetView,
      },
    ];

    const design: PaletteAction[] = [
      {
        id: 'reset-all',
        group: 'Design',
        label: 'Reset to the hand-drawn plan',
        keywords: 'defaults standard clear measurements',
        run: resetAll,
      },
    ];

    return [...views, ...display, ...deliverables, ...camera, ...design];
  }

  const palette = createPalette(paletteRoot, {
    getActions: paletteActions,
    trigger: document.getElementById('openPalette'),
  });

  /* -- reactive wiring ------------------------------------------------ */
  function handleChange(state: AppState, prev: AppState): void {
    const specChanged = state.spec !== prev.spec;
    const viewChanged = state.ui.view !== prev.ui.view;

    if (specChanged || !parts) rebuild(state);
    else applyVisibility(state);

    if (viewChanged) {
      controls.enableRotate = VIEW_DEFS[state.ui.view].rotate;
      moveTo(poseFor(state.ui.view, state.spec), animateNextView);
      animateNextView = true;
    } else if (specChanged && (state.ui.view === 'plan' || state.ui.view === 'left')) {
      /* These framings are computed from the room size, so refit them. */
      moveTo(poseFor(state.ui.view, state.spec), false);
    }

    panel.sync(state);
    persist(state);
    scheduleFrame();
  }

  const unsubscribe = store.subscribe(handleChange);

  /* -- resize --------------------------------------------------------- */
  function resize(): void {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const view = store.get().ui.view;
    if (view === 'plan' || view === 'left') moveTo(poseFor(view, store.get().spec), false);
    scheduleFrame();
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);

  /* -- keyboard ------------------------------------------------------- */
  const KEY_VIEWS: Readonly<Record<string, ViewId>> = {
    '1': 'iso',
    '2': 'plan',
    '3': 'entry',
    '4': 'left',
  };

  function onKeyDown(event: KeyboardEvent): void {
    /* Ctrl/⌘+K is the palette, from anywhere — including inside a field. */
    if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      if (!sheet.isOpen) palette.toggle();
      return;
    }

    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target;
    if (
      target instanceof HTMLElement &&
      (target.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName))
    ) {
      return;
    }

    const key = event.key.toLowerCase();

    /* The sheet is modal: B closes it, everything else waits behind it. */
    if (sheet.isOpen) {
      if (key === 'b') {
        event.preventDefault();
        sheet.close();
      }
      return;
    }

    /* Escape leaves the tour; T starts or stops it; / or ? open the palette. */
    if (key === 'escape' && tour.isRunning) {
      event.preventDefault();
      tour.stop();
      return;
    }

    if (key === 't') {
      event.preventDefault();
      tour.toggle();
      return;
    }

    if (key === '?' || key === '/') {
      event.preventDefault();
      tour.stop();
      palette.open();
      return;
    }

    if (key === 'b') {
      event.preventDefault();
      sheet.open(store.get().spec, capturePreview());
      return;
    }

    const view = KEY_VIEWS[key];
    if (view) {
      event.preventDefault();
      setView(view, true);
      return;
    }

    switch (key) {
      case 'd':
        setToggle('dims', !store.get().ui.dims);
        break;
      case 'i':
        setToggle('contents', !store.get().ui.contents);
        break;
      case 'c':
        setToggle('cutaway', !store.get().ui.cutaway);
        break;
      case 'e':
        setToggle('ceiling', !store.get().ui.ceiling);
        break;
      case 'r':
        resetView();
        break;
      case 's':
        savePng();
        break;
      case 'l':
        void panel.share();
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  window.addEventListener('keydown', onKeyDown);

  /* -- render loop ---------------------------------------------------- */
  /* A frame runs only when asked for: drag, damping, a tween, a state or
     size change. `controls` emits `change` while inertia is still moving,
     which queues the next frame until it settles. */
  function drawFrame(now: number): void {
    frame = undefined;
    stepTween(now);
    controls.update();
    renderer.render(scene, camera);
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width > 0 && height > 0) {
      labelLayer.update(camera, width, height, store.get().ui.view);
    }
    renderCount += 1;
    if (tween) scheduleFrame();
  }

  controls.addEventListener('change', scheduleFrame);

  function onContextLost(event: Event): void {
    event.preventDefault();
    contextLost = true;
    if (frame !== undefined) {
      window.cancelAnimationFrame(frame);
      frame = undefined;
    }
  }

  function onContextRestored(): void {
    contextLost = false;
    rebuild(store.get());
    scheduleFrame();
  }

  /* Double-clicking the room is the gesture twin of the R key. */
  function onCanvasDblClick(): void {
    resetView();
  }

  /* Taking the camera by hand also ends the tour. */
  function onCanvasPointerDown(): void {
    if (tour.isRunning) tour.stop();
  }

  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);
  canvas.addEventListener('dblclick', onCanvasDblClick);
  canvas.addEventListener('pointerdown', onCanvasPointerDown);

  /* -- boot ----------------------------------------------------------- */
  /** A slightly wider, higher start, so the model settles into frame. */
  function revealPose(pose: CameraPose): CameraPose {
    const target = new THREE.Vector3(...pose.target);
    const position = new THREE.Vector3(...pose.position).sub(target).multiplyScalar(1.2);
    position.y += 0.3;
    position.add(target);
    return { ...pose, position: [position.x, position.y, position.z], fov: pose.fov + 2 };
  }

  const initial = store.get();
  resize();
  rebuild(initial);
  controls.enableRotate = VIEW_DEFS[initial.ui.view].rotate;
  const openingPose = poseFor(initial.ui.view, initial.spec);
  if (reducedMotion.matches) {
    applyPose(openingPose);
  } else {
    applyPose(revealPose(openingPose));
    moveTo(openingPose, true, 900);
  }
  panel.sync(initial);
  /* Paint once synchronously so the first frame never waits on a callback. */
  drawFrame(performance.now());

  /* ?sheet=1 is the shareable, print-ready view of the same model. */
  if (new URLSearchParams(location.search).get('sheet') === '1') {
    sheet.open(initial.spec, capturePreview());
  }

  const app: App = {
    store,
    setView,
    resetView,
    resetAll,
    savePng,
    shareLink,
    toggleTour() {
      tour.toggle();
    },
    destroy() {
      unsubscribe();
      resizeObserver.disconnect();
      tour.stop();
      palette.close();
      sheet.close();
      window.removeEventListener('keydown', onKeyDown);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      canvas.removeEventListener('dblclick', onCanvasDblClick);
      canvas.removeEventListener('pointerdown', onCanvasPointerDown);
      if (urlTimer !== undefined) window.clearTimeout(urlTimer);
      if (frame !== undefined) window.cancelAnimationFrame(frame);
      frame = undefined;
      controls.removeEventListener('change', scheduleFrame);
      if (parts) {
        scene.remove(parts.root);
        disposeGeometries(parts.root);
        parts = null;
      }
      labelLayer.clear();
      lighting.dispose();
      mats.dispose();
      textures.dispose();
      environment.dispose();
      controls.dispose();
      renderer.dispose();
    },
  };

  window.__cellar = {
    store,
    app,
    scene,
    camera,
    controls,
    renderer,
    tour,
    palette,
    parts: () => parts,
    frames: () => renderCount,
  };

  return app;
}

declare global {
  interface Window {
    __cellar?: {
      store: Store<AppState>;
      app: App;
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
      controls: OrbitControls;
      renderer: THREE.WebGLRenderer;
      tour: Tour;
      palette: Palette;
      parts: () => SceneParts | null;
      frames: () => number;
    };
  }
}
