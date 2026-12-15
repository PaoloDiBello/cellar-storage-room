/** One polite, self-dismissing message. A queue would only add noise. */

export interface Toasts {
  show(message: string): void;
}

const VISIBLE_MS = 3000;

export function createToasts(root: HTMLElement): Toasts {
  let timer: number | undefined;

  return {
    show(message: string): void {
      if (timer !== undefined) window.clearTimeout(timer);
      root.textContent = message;
      root.classList.add('on');
      timer = window.setTimeout(() => {
        root.classList.remove('on');
        timer = undefined;
      }, VISIBLE_MS);
    },
  };
}
