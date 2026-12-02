import { describe, expect, it } from "vitest";
import { calculateMiniGameReward } from "./index.js";

describe("calculateMiniGameReward", () => {
  it("memberikan reward penuh bila masih di bawah batas harian", () => {
    expect(calculateMiniGameReward(20, 10)).toBe(10);
  });

  it("memotong reward agar tidak melewati batas harian", () => {
    expect(calculateMiniGameReward(94, 10)).toBe(6);
  });

  it("mengembalikan 0 bila batas harian sudah tercapai", () => {
    expect(calculateMiniGameReward(100, 10)).toBe(0);
  });
});
