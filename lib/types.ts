// Shared types: the contract between the game screens and the AI routes.
// Change only after telling your teammate (see docs/PLAN.md).

export type Stats = { money: number; fund: number; stress: number; energy: number };

export type GameState = Stats & {
  day: number; // 1..30
  allowance: number; // monthly allowance, local currency
  dailyBudget: number; // from the Budget Planner
  history: string[]; // short log of past days
};

export type Effects = Partial<Stats>; // deltas, e.g. { money: -12, stress: 5 }

export type Choice = {
  label: string;
  effects: Effects;
  note?: string;
  debt?: { day: number; amount: number }; // pay later, e.g. a visa fee instalment
};

export type GameEvent = {
  id?: string; // deck card id, so a card is not repeated
  theme?: string; // what the card is about (see THEMES), so the same topic isn't served again and again
  day: number;
  kind: "daily" | "social" | "shock";
  title: string;
  story: string;
  cost?: number;
  choices: Choice[];
  negotiable?: { character: string; goal: string };
};

export type BucketId = "food" | "transport" | "phone" | "study" | "fun" | "fund" | "savings";

export type BudgetBucket = {
  id: BucketId;
  label: string;
  amount: number; // per month, whole units of the currency
  daily: boolean; // true = spent day by day (part of the daily budget)
  why: string;
};

export type BudgetPlan = {
  allowance: number; // per month after rent, in the place's currency
  place: string; // Place id (lib/places.ts)
  currency: string; // ISO code, e.g. MYR, GBP
  isDemo: boolean; // true when the player skipped and the RM 400 demo was used
  buckets: BudgetBucket[]; // amounts add up to the allowance
  dailyBudget: number; // sum of daily buckets / 30
  fundTarget: number; // emergency fund for the month
  savings: number;
  reasons: string[]; // 2-4 short tips
  source: "ai" | "fallback";
  model?: string;
};

export type RecoveryPlan = {
  title: string;
  steps: string[];
  effects: Effects;
  dailyCut?: { amount: number; days: number };
  survives: boolean;
};
