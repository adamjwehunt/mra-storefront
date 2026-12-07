import { describe, expect, it } from "vitest";
import { BAR_HIDE_TRAVEL, BAR_SHOW_TRAVEL, BAR_TOP_ZONE, computeBarScroll, initialBarScrollState } from "./shop-category-scroll";

const run = (ys: number[], start = initialBarScrollState(0)) => ys.reduce(computeBarScroll, start);
const hiddenAt600 = () => run([600], initialBarScrollState(300));

describe("computeBarScroll", () => {
  it("stays visible near the top however far it travels", () => {
    expect(run([20, 60, 100, BAR_TOP_ZONE - 1]).hidden).toBe(false);
  });

  it("hides after enough cumulative downward travel past the top zone", () => {
    const start = BAR_TOP_ZONE + 10;
    expect(run([start + BAR_HIDE_TRAVEL - 1], initialBarScrollState(start)).hidden).toBe(false);
    expect(run([start + BAR_HIDE_TRAVEL], initialBarScrollState(start)).hidden).toBe(true);
  });

  it("accumulates many small downward steps", () => {
    const ys = Array.from({ length: 30 }, (_, i) => 200 + (i + 1) * 5);
    expect(run(ys, initialBarScrollState(200)).hidden).toBe(true);
  });

  it("ignores small upward nudges while hidden", () => {
    const hidden = hiddenAt600();
    expect(hidden.hidden).toBe(true);
    expect(run([590, 580], hidden).hidden).toBe(true);
    expect(run([600 - BAR_SHOW_TRAVEL + 1], hidden).hidden).toBe(true);
  });

  it("shows after a meaningful upward scroll", () => {
    const hidden = hiddenAt600();
    expect(run([600 - BAR_SHOW_TRAVEL], hidden).hidden).toBe(false);
    expect(run([550, 500], hidden).hidden).toBe(false);
  });

  it("resets accumulated travel when direction changes", () => {
    // 50 up, then 20 down, then 50 up: never 70 in one direction.
    expect(run([550, 570, 520], hiddenAt600()).hidden).toBe(true);
  });

  it("does not hide again until a fresh downward run after showing", () => {
    let s = run([500], hiddenAt600());
    expect(s.hidden).toBe(false);
    s = run([530], s);
    expect(s.hidden).toBe(false);
    s = run([560], s);
    expect(s.hidden).toBe(true);
  });

  it("always shows inside the top zone and tolerates negative offsets", () => {
    expect(run([BAR_TOP_ZONE - 1], hiddenAt600()).hidden).toBe(false);
    expect(run([-40], hiddenAt600()).hidden).toBe(false);
  });

  it("returns the same state object when position is unchanged", () => {
    const s = initialBarScrollState(300);
    expect(computeBarScroll(s, 300)).toBe(s);
  });
});
