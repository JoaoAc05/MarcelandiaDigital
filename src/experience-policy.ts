import { isEmergencyVehicle, PUBLIC_SECTOR } from './emergency.ts';

// User-facing rules shared by the city and its interface.
export const DETAIL_LABEL_ZOOM = 1.8;
export const MOBILE_LABEL_ZOOM = 3.4;
export const MOBILE_MAX_VISIBLE_NAMES = 4;
export const NAVIGATION_IDLE_MS = 6500;

export function toggleSector(current: string, requested: string): string {
  return requested === current ? 'all' : requested;
}

export function sectorIncludes(
  activeSector: string,
  sector: string,
  publicService = false,
): boolean {
  return (
    activeSector === 'all' ||
    (publicService
      ? activeSector === PUBLIC_SECTOR
      : activeSector === sector && activeSector !== PUBLIC_SECTOR)
  );
}

export function showCompactPin(
  id: string,
  activeSector: string,
  included: boolean,
  mobile = false,
): boolean {
  return (
    (isEmergencyVehicle(id) || mobile || activeSector !== 'all') &&
    included &&
    !id.startsWith('plot-')
  );
}

export function allowMobileNames(mobile: boolean, visibleEntities: number): boolean {
  return !mobile || visibleEntities <= MOBILE_MAX_VISIBLE_NAMES;
}

export function showMapPin(id: string, zoom: number, mobile: boolean): boolean {
  return !isEmergencyVehicle(id) || mobile || zoom >= DETAIL_LABEL_ZOOM;
}

export type MapLabelPosition = {
  x: number;
  y: number;
  visible: boolean;
  showName: boolean;
  showPin: boolean;
};
export type MapRect = { left: number; top: number; right: number; bottom: number };

/** A marker is anchored at its bottom centre; its small arrow also needs clearance. */
export function markerRect(x: number, y: number, width: number, height: number): MapRect {
  return { left: x - width / 2, top: y - height, right: x + width / 2, bottom: y + 5 };
}

export function overlaps(a: MapRect, b: MapRect, gap = 0): boolean {
  return (
    a.left < b.right + gap &&
    a.right > b.left - gap &&
    a.top < b.bottom + gap &&
    a.bottom > b.top - gap
  );
}

/** Use the real screen rectangles of the controls, panels and previously placed markers.
 * No forced fallback can put an interactive marker over a control. */
export function placeMapMarker(
  anchor: { x: number; y: number },
  width: number,
  height: number,
  viewportWidth: number,
  viewportHeight: number,
  obstacles: readonly MapRect[],
  occupied: readonly MapRect[],
  compact = false,
): { x: number; y: number; rect: MapRect } | null {
  const minX = width / 2 + 6,
    maxX = viewportWidth - width / 2 - 6;
  const minY = height + 6,
    maxY = viewportHeight - 10;
  if (width <= 0 || height <= 0 || minX > maxX || minY > maxY) return null;
  const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
  let best: { x: number; y: number; rect: MapRect; cost: number } | null = null;
  const stepX = compact ? width + 5 : (width + 14) * 0.4;
  const stepY = height + 5;
  for (const dy of [0, -1, 1, -2, 2, -3, 3, -4, 4, -5]) {
    for (const dx of [0, -1, 1, -2, 2, -3, 3]) {
      const x = clamp(anchor.x + dx * stepX, minX, maxX);
      const y = clamp(anchor.y + dy * stepY, minY, maxY);
      const rect = markerRect(x, y, width, height);
      if (obstacles.some((b) => overlaps(rect, b, 6)) || occupied.some((b) => overlaps(rect, b, 4)))
        continue;
      // The first candidate is the nearest position inside the viewport.
      // Avoid evaluating dozens of alternatives when no collision exists.
      if (dx === 0 && dy === 0) return { x, y, rect };
      const cost =
        Math.abs(x - anchor.x) * 0.95 + Math.abs(y - anchor.y) * 1.25 + (dy > 0 ? 17 : 0);
      if (!best || cost < best.cost) best = { x, y, rect, cost };
    }
  }
  return best;
}

export function isNightAt(date: Date): boolean {
  const hour = date.getHours();
  return hour >= 18 || hour < 6;
}

export function showMapLabel(id: string, zoom: number, width: number, mobile: boolean): boolean {
  if (isEmergencyVehicle(id)) return false;
  if (id.startsWith('taxi-')) return zoom >= (mobile ? MOBILE_LABEL_ZOOM : DETAIL_LABEL_ZOOM);
  if (id.startsWith('plot-')) return width > 560 || zoom > DETAIL_LABEL_ZOOM;
  return !mobile || zoom >= MOBILE_LABEL_ZOOM;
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
