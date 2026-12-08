import { DAILY_MINI_GAME_COIN_LIMIT } from "@virtual-office/shared";

export * from "./movement.js";
export * from "./economy.js";
export * from "./proximity.js";

/**
 * Menghitung jumlah koin reward yang masih dapat diberikan dari mini game
 * berdasarkan batas harian default (100 koin per hari, reset 00:00 WIB).
 */
export function calculateMiniGameReward(
  earnedToday: number,
  requestedReward: number,
  dailyLimit: number = DAILY_MINI_GAME_COIN_LIMIT,
): number {
  if (requestedReward <= 0 || earnedToday >= dailyLimit) {
    return 0;
  }
  return Math.min(requestedReward, dailyLimit - Math.max(0, earnedToday));
}
