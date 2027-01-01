export type NetworkSignBounds = { halfWidth: number; frontRoad: number };
export type NetworkExitStyle = 'monument' | 'sign';
export const NETWORK_EXIT_ROTATION = Math.PI / 2;
export function networkSignPosition(bounds: NetworkSignBounds): [number, number] {
  // West shoulder, beside the front edge rather than in the middle of A01.
  return [-bounds.halfWidth + 8, bounds.frontRoad + 7];
}
export function networkExitStyle(value: unknown): NetworkExitStyle {
  if (value === undefined || value === 'sign') return 'sign';
  if (value === 'monument') return 'monument';
  throw Error('config/city-network-dev.json: exitStyle deve ser monument ou sign.');
}
export function showNetworkExitLabel(zoom: number, mobile: boolean) {
  return zoom >= (mobile ? 3.4 : 2.05);
}
export function networkExitFootprint(style: NetworkExitStyle): [number, number] {
  return style === 'monument' ? [3.75, 3.75] : [1.2, 4.6];
}
