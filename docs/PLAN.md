# Broke Till Friday — project plan

Team FENIX (Bekhzodbek Akhmadaliev, Salma Gulzari) · LARPATHON, 22 Dec 2026

## The real problem

We are international students in Penang. Every month we get a fixed allowance. Daily costs
(food, Grab, rent, laundry, data) eat most of it, and friends' invitations eat the rest. Then
something sudden happens: the student visa has to be renewed, someone has to go to the
hospital (KMC), the laptop dies before a deadline. If there are no savings, one surprise breaks
the whole month.

## The game

You play one month (30 days) as a student in Penang.

- **Wallet (RM):** money for this month.
- **Emergency fund (RM):** savings kept aside for surprises.
- **Stress** and **Energy** bars. Stress 100 or energy 0 ends the run.
- Each day: fixed daily cost, then an **event card** with choices.
- **Shocks:** visa renewal, hospital visit, broken laptop, rent increase, flight home.
- **Win:** reach day 30 with money left and the emergency fund intact (or rebuilt).

## Where the AI is (it drives the game, not a side chat)

| Agent | When | What it returns (JSON that drives the UI) |
|---|---|---|
| **Budget Planner** | Start of the month | Splits the allowance into a daily budget, an emergency-fund target and savings, with reasons |
| **Game Master** | Every day | The day's event card, built from the player's state and history, including when a shock hits |
| **Crisis Advisor** | When a shock hits | 2–3 recovery plans (use the fund, cut the daily budget for N days, side gig, payment plan). It checks each plan with a `simulate_plan` tool before offering it |
| **Negotiator** | Some events (landlord, roommate, friend) | A character the player talks to; the AI judges the argument and returns the stat changes |
| **Coach** | End of the run | A review of the player's choices and real tips for daily cost and saving |

Every AI call uses a model fallback chain (best model first). Its JSON is checked before use.
If all models fail, a built-in event deck keeps the game playable.

## Process model: incremental

Each increment adds one working slice on top of the last one. Every increment ends with a
commit, a deploy to Vercel and a quick playtest, so there is always a playable version.

| # | Time (MYT) | Increment | Bekhzodbek | Salma | Done when |
|---|---|---|---|---|---|
| 0 | 14:55–15:15 | Setup | Repo, plan, JSON contract, Vercel project | Accept invite, clone, `npm install`, `npm run dev` | Both run the app locally |
| 1 | 15:15–16:00 | Core loop, no AI | Game state, rules engine, built-in event deck | Game screen: bars, day counter, event card, choices, game over | A 30-day run is playable offline |
| 2 | 16:00–16:50 | AI Budget Planner + Game Master | `/api/plan`, `/api/event`, fallback chain | Start screen (allowance input, plan view), loading states | Events come from the AI and adapt to state |
| 3 | 16:50–17:40 | Shocks + Crisis Advisor | Shock events, `/api/advise` with `simulate_plan` tool | Shock modal, plan cards, emergency fund UI | A visa or KMC shock can be survived through an AI plan |
| — | 17:30 | **Safety net** | | | **Playable version live on Vercel** |
| 4 | 17:40–18:30 | Negotiator + Coach | `/api/negotiate`, `/api/coach` | Chat panel, end-of-month report screen | Full loop with all five agents |
| 5 | 18:30–19:15 | Polish | Prompt tuning, README | Animations, sound, mobile, domain hookup | Feels finished; domain live |
| 6 | 19:15–20:15 | Ship | Demo script, Devpost text | Record the 90 s video | Submitted on Devpost |

## Rules for working together

- Salma works in `app/page.tsx`, `app/game/` and `components/`. Bekhzodbek works in `app/api/` and `lib/`.
  Shared types live in `lib/types.ts`; change them only after telling the other person.
- Commit every 30–45 minutes with clear messages. `git pull` before `git push`.
- Keys live only in `.env.local` and Vercel settings. Never commit them.

## JSON contract

```ts
type Stats = { money: number; fund: number; stress: number; energy: number };

type GameState = Stats & {
  day: number;              // 1..30
  allowance: number;        // monthly allowance, RM
  dailyBudget: number;      // from the Budget Planner
  history: string[];        // short log of past days
};

type Effects = Partial<Stats>; // deltas, e.g. { money: -12, stress: 5 }

type Choice = { label: string; effects: Effects; note?: string };

type GameEvent = {
  day: number;
  kind: "daily" | "social" | "shock";
  title: string;
  story: string;            // 1–3 sentences
  cost?: number;            // for shocks: what it costs in RM
  choices: Choice[];        // 2–3
  negotiable?: { character: string; goal: string };
};

type BudgetPlan = {
  dailyBudget: number;
  fundTarget: number;
  savings: number;
  reasons: string[];
};

type RecoveryPlan = {
  title: string;
  steps: string[];
  effects: Effects;         // immediate change
  dailyCut?: { amount: number; days: number };
  survives: boolean;        // result of simulate_plan
};
```

Endpoints: `POST /api/plan` → `BudgetPlan`, `POST /api/event` → `GameEvent`,
`POST /api/advise` → `RecoveryPlan[]`, `POST /api/negotiate` → `{ reply, done, effects }`,
`POST /api/coach` → `{ verdict, tips: string[] }`. Each takes the `GameState` in the body.
