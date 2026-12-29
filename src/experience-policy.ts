// User-facing rules shared by the city and its interface.
export const DETAIL_LABEL_ZOOM = 1.8;

export function isNightAt(date: Date): boolean {
  const hour = date.getHours();
  return hour >= 18 || hour < 6;
}

export function showMapLabel(id: string, zoom: number, width: number, mobile: boolean): boolean {
  if (id.startsWith('taxi-')) return zoom >= DETAIL_LABEL_ZOOM;
  if (id.startsWith('plot-')) return width > 560 || zoom > DETAIL_LABEL_ZOOM;
  return !mobile || zoom >= DETAIL_LABEL_ZOOM;
}

// Only count active, unpaused time. Visibility changes reset the frame baseline.
export class AnimationClock {
  private elapsed = 0;

  advance(delta: number, paused: boolean): number {
    if (!paused && Number.isFinite(delta)) this.elapsed += Math.max(0, delta);
    return this.elapsed;
  }

  get seconds(): number {
    return this.elapsed;
  }
}
