export const tourGuideKey = 'md-tour-guide-v1';

export function shouldShowTourGuide(state: {
  seen: boolean;
  ready: boolean;
  pendingPrivacy: boolean;
  busy: boolean;
}) {
  return !state.seen && state.ready && !state.pendingPrivacy && !state.busy;
}

/** Position the hint on the roomier side of the button, clamped to the viewport. */
export function tourGuideLayout(
  target: { left: number; top: number; width: number; height: number },
  viewport: { width: number; height: number },
) {
  const margin = 12;
  const gap = 30;
  const width = Math.max(0, Math.min(285, viewport.width - margin * 2));
  const center = target.left + target.width / 2;
  const left = Math.max(margin, Math.min(center - width / 2, viewport.width - margin - width));
  const below = viewport.height - target.top - target.height - margin - gap;
  const above = target.top - margin - gap;
  const placeBelow = below >= 150 || below >= above;
  return {
    width,
    left,
    above: !placeBelow,
    top: placeBelow ? target.top + target.height + gap : undefined,
    bottom: placeBelow ? undefined : viewport.height - target.top + gap,
    maxHeight: Math.max(0, placeBelow ? below : above),
    arrowX: center,
    arrowY: placeBelow ? target.top + target.height + 3 : target.top - 29,
  };
}
