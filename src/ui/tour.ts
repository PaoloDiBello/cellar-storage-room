import type { ViewId } from '../types';

/**
 * A guided tour of the four authored views. The module owns the captions, the
 * timer and the stop control; the app decides what showing a step means (it
 * moves the camera). Starts only on request and stops on Escape, the Stop
 * button, a click on the model, or after the last step.
 */

export interface TourStep {
  view: ViewId;
  caption: string;
  /** How long this step stays on screen, in ms. */
  hold?: number;
}

export interface TourOptions {
  steps: readonly TourStep[];
  onShow: (step: TourStep, index: number) => void;
  onStart: () => void;
  onStop: () => void;
}

export interface Tour {
  start(): void;
  stop(): void;
  toggle(): void;
  readonly isRunning: boolean;
}

const DEFAULT_HOLD_MS = 5400;

function required<T extends Element>(root: ParentNode, selector: string): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`Tour element not found: ${selector}`);
  return element;
}

export function createTour(
  root: HTMLElement,
  { steps, onShow, onStart, onStop }: TourOptions,
): Tour {
  const caption = required<HTMLElement>(root, '#tourCaption');
  const dots = required<HTMLElement>(root, '#tourDots');
  const stopButton = required<HTMLButtonElement>(root, '#tourStop');

  let running = false;
  let index = -1;
  let timer: number | undefined;

  function clearTimer(): void {
    if (timer !== undefined) window.clearTimeout(timer);
    timer = undefined;
  }

  function paintDots(): void {
    dots.innerHTML = '';
    steps.forEach((_step, stepIndex) => {
      const dot = document.createElement('span');
      dot.className = 'tour-dot';
      if (stepIndex === index) dot.dataset.on = 'true';
      dots.append(dot);
    });
  }

  function advance(): void {
    if (!running) return;
    index += 1;
    const step = steps[index];
    if (!step) {
      stop();
      return;
    }

    caption.textContent = step.caption;
    /* Restart the fade even when the caption changes in the same frame. */
    caption.classList.remove('in');
    void caption.offsetWidth;
    caption.classList.add('in');
    paintDots();
    onShow(step, index);

    clearTimer();
    timer = window.setTimeout(advance, step.hold ?? DEFAULT_HOLD_MS);
  }

  function start(): void {
    if (running) return;
    running = true;
    index = -1;
    root.hidden = false;
    document.body.classList.add('touring');
    onStart();
    advance();
  }

  function stop(): void {
    if (!running) return;
    running = false;
    clearTimer();
    root.hidden = true;
    document.body.classList.remove('touring');
    caption.classList.remove('in');
    onStop();
  }

  stopButton.addEventListener('click', stop);
  paintDots();

  return {
    start,
    stop,
    toggle(): void {
      if (running) stop();
      else start();
    },
    get isRunning(): boolean {
      return running;
    },
  };
}
