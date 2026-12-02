const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;

function toJakartaShiftedDate(date: Date): Date {
  return new Date(date.getTime() + JAKARTA_OFFSET_MS);
}

export function getJakartaDateKey(date: Date = new Date()): string {
  const shifted = toJakartaShiftedDate(date);
  return shifted.toISOString().slice(0, 10);
}

/**
 * Mengembalikan awal hari (00:00 WIB) dalam UTC Date.
 */
export function getJakartaDayStart(date: Date = new Date()): Date {
  const shifted = toJakartaShiftedDate(date);
  shifted.setUTCHours(0, 0, 0, 0);
  return new Date(shifted.getTime() - JAKARTA_OFFSET_MS);
}

/**
 * Mengembalikan awal minggu (Senin 00:00 WIB) dalam UTC Date.
 */
export function getJakartaWeekStart(date: Date = new Date()): Date {
  const shifted = toJakartaShiftedDate(date);
  const day = shifted.getUTCDay(); // 0 = Minggu, 1 = Senin
  const diffToMonday = day === 0 ? -6 : 1 - day;
  shifted.setUTCDate(shifted.getUTCDate() + diffToMonday);
  shifted.setUTCHours(0, 0, 0, 0);
  return new Date(shifted.getTime() - JAKARTA_OFFSET_MS);
}

/**
 * Mengembalikan awal bulan (tanggal 1, 00:00 WIB) dalam UTC Date.
 */
export function getJakartaMonthStart(date: Date = new Date()): Date {
  const shifted = toJakartaShiftedDate(date);
  shifted.setUTCDate(1);
  shifted.setUTCHours(0, 0, 0, 0);
  return new Date(shifted.getTime() - JAKARTA_OFFSET_MS);
}

export function getQuestPeriodKey(
  period: "ONCE" | "DAILY" | "WEEKLY",
  date: Date = new Date(),
): string {
  if (period === "ONCE") return "once";
  if (period === "DAILY") return `daily:${getJakartaDateKey(date)}`;
  const weekStart = getJakartaWeekStart(date);
  return `weekly:${getJakartaDateKey(weekStart)}`;
}

export function getLeaderboardStartDate(
  period: "week" | "month" | "all",
  date: Date = new Date(),
): Date | null {
  if (period === "week") return getJakartaWeekStart(date);
  if (period === "month") return getJakartaMonthStart(date);
  return null;
}

export function evaluateQuizScore(correctCount: number): {
  score: number;
  isWin: boolean;
  baseCoinReward: number;
} {
  const safeCount = Math.max(0, Math.min(5, correctCount));
  return {
    score: safeCount,
    isWin: safeCount >= 4,
    baseCoinReward: safeCount * 2,
  };
}
