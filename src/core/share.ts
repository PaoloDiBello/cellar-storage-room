import type { Spec, ViewId } from '../types';
import { cm } from './math';

/** URL parameter → spec field, in centimetres. */
export const SHARE_SPEC_KEYS = {
  w: 'width',
  l: 'length',
  h: 'height',
  th: 'worktopHeight',
  td: 'worktopDepth',
} as const satisfies Record<string, keyof Spec>;

/**
 * Build the link that reproduces the current view and dimensions. Pure on
 * purpose: callers can copy the result without waiting for the debounced
 * `history.replaceState`, which is what keeps a fast click from copying a stale
 * address-bar URL. Other parameters (`preset`, `sheet`) are left alone.
 */
export function buildShareUrl(base: string | URL, spec: Spec, view: ViewId): string {
  const url = new URL(base);
  url.searchParams.set('view', view);
  for (const [param, key] of Object.entries(SHARE_SPEC_KEYS)) {
    url.searchParams.set(param, String(cm(spec[key])));
  }
  return url.toString();
}
