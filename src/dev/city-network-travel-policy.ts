/** Timings of the illustrative road trip; never interpreted as road distance or ETA. */
export const DEPARTURE_MS = 1150;
export const ARRIVAL_MS = 5050;
export const TRAVEL_MS = 7200;
export type TravelStage = "departure" | "road" | "arrival";
export function travelStage(elapsed: number): TravelStage {
  return elapsed < DEPARTURE_MS
    ? "departure"
    : elapsed < ARRIVAL_MS
      ? "road"
      : "arrival";
}
export function travelProgress(elapsed: number): number {
  return Math.max(0, Math.min(1, elapsed / TRAVEL_MS));
}
