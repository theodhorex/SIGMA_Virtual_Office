import { describe, expect, it } from "vitest";
import {
  evaluateQuizScore,
  getJakartaDateKey,
  getQuestPeriodKey,
} from "./economy.js";

describe("economy & time periods (Asia/Jakarta)", () => {
  it("menghitung tanggal WIB dengan benar melewati tengah malam UTC", () => {
    // 2026-12-03 18:00:00 UTC = 2026-12-04 01:00:00 WIB
    const utcDate = new Date("2026-12-03T18:00:00.000Z");
    expect(getJakartaDateKey(utcDate)).toBe("2026-12-04");
  });

  it("membuat periodKey mingguan dimulai dari hari Senin WIB", () => {
    // Kamis 3 Des 2026 -> Seninnya adalah 30 Nov 2026
    const thursday = new Date("2026-12-03T10:00:00.000Z");
    expect(getQuestPeriodKey("WEEKLY", thursday)).toBe("weekly:2026-11-30");
  });

  it("menghitung skor kuis: 2 koin per benar, menang jika benar >= 4", () => {
    expect(evaluateQuizScore(3)).toEqual({
      score: 3,
      isWin: false,
      baseCoinReward: 6,
    });
    expect(evaluateQuizScore(4)).toEqual({
      score: 4,
      isWin: true,
      baseCoinReward: 8,
    });
  });
});
