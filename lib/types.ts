// Shared types: the contract between the game screens and the AI routes.
// Change only after telling your teammate (see docs/PLAN.md).

export type Stats = { money: number; fund: number; stress: number; energy: number };

export type GameState = Stats & {
  day: number; // 1..30
  allowance: number; // monthly allowance, RM
  dailyBudget: number; // from the Budget Planner
  history: string[]; // short log of past days
};

export type Effects = Partial<Stats>; // deltas, e.g. { money: -12, stress: 5 }

export type Choice = { label: string; effects: Effects; note?: string };

export type GameEvent = {
  day: number;
  kind: "daily" | "social" | "shock";
  title: string;
  story: string;
  cost?: number;
  choices: Choice[];
  negotiable?: { character: string; goal: string };
};

export type BudgetPlan = {
  dailyBudget: number;
  fundTarget: number;
  savings: number;
  reasons: string[];
};

export type RecoveryPlan = {
  title: string;
  steps: string[];
  effects: Effects;
  dailyCut?: { amount: number; days: number };
  survives: boolean;
};
