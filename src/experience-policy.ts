import { isEmergencyVehicle, PUBLIC_SECTOR } from './emergency.ts';

// User-facing rules shared by the city and its interface.
export const DETAIL_LABEL_ZOOM = 1.8;
export const MOBILE_LABEL_ZOOM = 3.4;
export const MOBILE_VEHICLE_PIN_ZOOM = 2.5;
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
    !id.startsWith('plot-') &&
    !id.startsWith('taxi-')
  );
}

export function allowMobileNames(mobile: boolean, visibleEntities: number): boolean {
  return !mobile || visibleEntities <= MOBILE_MAX_VISIBLE_NAMES;
}

export function showMapPin(id: string, zoom: number, mobile: boolean): boolean {
  if (id.startsWith('taxi-') || id.startsWith('plot-')) return false;
  return !isEmergencyVehicle(id) || zoom >= (mobile ? MOBILE_VEHICLE_PIN_ZOOM : DETAIL_LABEL_ZOOM);
}

export type MapLabelPosition = {
  x: number;
  y: number;
  visible: boolean;
  showName: boolean;
  showPin: boolean;
};
/** Keep the marker attached to the projected point; overlays and other markers
 * are layered with CSS, never used to shift this position. */
export function mapMarkerTransform(position: { x: number; y: number }): string {
  return (
    'translate3d(' +
    Math.round(position.x) +
    'px,' +
    Math.round(position.y) +
    'px,0) translate(-50%,-100%)'
  );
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
