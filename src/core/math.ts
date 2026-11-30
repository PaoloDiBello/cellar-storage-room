export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Perspective distance needed to fit a `width × height` subject.
 * Mirrors the framing used by the camera helpers, with an explicit aspect so it
 * can be unit-tested without a renderer.
 */
export function fitDistance(
  width: number,
  height: number,
  fovDeg: number,
  aspect: number,
  margin = 1.08,
): number {
  const t = Math.tan((fovDeg * Math.PI) / 360);
  return Math.max((height * margin) / 2 / t, (width * margin) / 2 / (t * aspect));
}

export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

/** Rounded to centimetres, for labels and the spec table. */
export function cm(metres: number): number {
  return Math.round(metres * 100);
}

/** Rounded to millimetres, for the build sheet and its cut list. */
export function mm(metres: number): number {
  return Math.round(metres * 1000);
}
