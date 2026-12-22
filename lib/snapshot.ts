// What the browser sends the AI agents about the current game. Plain data, safe to share
// between client and server.

import type { Game } from "./engine";

export type Snapshot = {
  day: number;
  money: number;
  fund: number;
  stress: number;
  energy: number;
  allowance: number;
  dailyBudget: number;
  priceScale: number;
  savings: number;
  debts: { day: number; amount: number }[];
  recent: string[]; // newest first, a few lines of the game log
  usedTitles: string[]; // cards already seen, so the AI doesn't repeat them
};

export function snapshot(g: Game, usedTitles: string[]): Snapshot {
  return {
    day: g.day,
    money: g.money,
    fund: g.fund,
    stress: g.stress,
    energy: g.energy,
    allowance: g.allowance,
    dailyBudget: g.dailyBudget,
    priceScale: g.priceScale,
    savings: g.savings,
    debts: g.debts.map((d) => ({ day: d.day, amount: d.amount })),
    recent: g.log.slice(0, 6),
    usedTitles: usedTitles.slice(-20),
  };
}

const num = (v: unknown, min: number, max: number, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
};

/** Read a snapshot from an untrusted request body, with every number in a sane range. */
export function readSnapshot(raw: unknown): Snapshot {
  const r = (raw ?? {}) as Record<string, unknown>;
  const strings = (v: unknown, max: number) =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").map((x) => x.slice(0, 120)).slice(0, max) : [];
  const debts = Array.isArray(r.debts)
    ? r.debts.slice(0, 5).map((d) => ({ day: num((d as { day?: unknown }).day, 1, 30, 28), amount: num((d as { amount?: unknown }).amount, 0, 20_000, 0) }))
    : [];
  return {
    day: Math.round(num(r.day, 1, 30, 1)),
    money: num(r.money, -1_000, 20_000, 0),
    fund: num(r.fund, 0, 20_000, 0),
    stress: num(r.stress, 0, 100, 20),
    energy: num(r.energy, 0, 100, 80),
    allowance: num(r.allowance, 100, 20_000, 400),
    dailyBudget: num(r.dailyBudget, 0, 2_000, 10),
    priceScale: num(r.priceScale, 0.5, 1.6, 1),
    savings: num(r.savings, 0, 20_000, 0),
    debts,
    recent: strings(r.recent, 6),
    usedTitles: strings(r.usedTitles, 20),
  };
}

export function describe(s: Snapshot): string {
  const daysLeft = 30 - s.day + 1;
  const perDay = (s.money + s.fund) / daysLeft;
  return [
    `Day ${s.day} of 30 (${daysLeft} days left). Monthly allowance after rent: RM ${s.allowance}.`,
    `Wallet RM ${s.money.toFixed(2)}, emergency fund RM ${s.fund.toFixed(2)}, savings RM ${s.savings} (locked).`,
    `That is RM ${perDay.toFixed(2)} per day left; the plan was RM ${s.dailyBudget} per day.`,
    `Stress ${Math.round(s.stress)}/100 (100 = burnout, game over). Energy ${Math.round(s.energy)}/100 (0 = collapse, forced KMC visit).`,
    s.debts.length ? `Instalments still to pay: ${s.debts.map((d) => `RM ${d.amount} on day ${d.day}`).join(", ")}.` : "",
    `Price level for this student: a home-cooked meal RM ${(4 * s.priceScale).toFixed(1)}, mamak RM ${(8 * s.priceScale).toFixed(1)}, a short Grab RM ${(11 * s.priceScale).toFixed(0)}.`,
    s.recent.length ? `Recent days (newest first): ${s.recent.join(" | ")}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}
