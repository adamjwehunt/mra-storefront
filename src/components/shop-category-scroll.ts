/** Pure scroll-direction logic for the mobile shop category bar. */
export const BAR_TOP_ZONE = 120; // px from the top where the bar is always shown
export const BAR_HIDE_TRAVEL = 60; // cumulative downward px (since last direction change) before hiding
export const BAR_SHOW_TRAVEL = 70; // cumulative upward px (since last direction change) before showing

export interface BarScrollState {
  hidden: boolean;
  lastY: number;
  /** Signed distance travelled since the last direction change (down positive). */
  travel: number;
}

export const initialBarScrollState = (y = 0): BarScrollState => ({ hidden: false, lastY: Math.max(0, y), travel: 0 });

export function computeBarScroll(prev: BarScrollState, rawY: number): BarScrollState {
  const y = Math.max(0, rawY); // iOS rubber-banding reports negative offsets
  const delta = y - prev.lastY;
  if (delta === 0) return prev;
  const travel = Math.sign(delta) === Math.sign(prev.travel) ? prev.travel + delta : delta;
  let hidden = prev.hidden;
  if (y < BAR_TOP_ZONE) hidden = false;
  else if (travel >= BAR_HIDE_TRAVEL) hidden = true;
  else if (travel <= -BAR_SHOW_TRAVEL) hidden = false;
  return { hidden, lastY: y, travel };
}
