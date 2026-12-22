# Broke Till Friday 💸

**Survive one month as an international student, wherever you study.** It started in Penang, and now it works in 11 study cities, each with its own currency.
Daily costs, friends, and the surprises nobody budgets for: visa renewal, a hospital visit, a dead laptop.

▶️ **Play:** https://broketillfriday.app (backup: https://broke-till-friday.vercel.app)
👥 **Team FENIX:** Bekhzodbek Akhmadaliev · Salma Gulzari
🏁 Built in 6 hours for **LARPATHON** (22 Dec 2026)

---

## The real problem

We are international students in Penang, Malaysia. Every month we get a fixed allowance. Food, buses,
Grab rides, data and printing eat most of it, and friends' invitations eat the rest. Then something
sudden happens: the **student visa must be renewed**, someone ends up at the **hospital (KMC)**, the
laptop dies before a deadline. Without savings, one surprise breaks the whole month.

## How the game shows it, and how you handle it

| Game element | The problem | How you handle it |
|---|---|---|
| **Allowance & AI budget plan** | Everyone gets a different amount | Type yours (or skip for the RM 400 demo student). The AI splits it into a daily budget, an emergency fund and savings |
| **Wallet + emergency fund** | Daily money and "surprise money" get mixed up | Two separate pots. Overspend and the game quietly takes it from your fund |
| **A new situation every day** | Cheap costs energy, easy costs money | You overslept, someone ate your food, a friend visits: save, go middle, or pay for comfort. It reacts when you are tired, stressed, short of money or just had an emergency |
| **Stress & energy bars** | Saving money costs sanity too | Stress 100 = burnout. Energy 0 = you collapse and pay for a KMC visit |
| **Event cards with a 35 s timer** | Life doesn't wait for you to decide | Pick in time, or you go along with the first option |
| **Shocks** | Visa renewal, KMC, broken laptop | Pay from the fund, earn extra, or ask to pay in instalments |
| **Payday (day 30)** | Did you make it? | Score, stars, and an AI coach's review of your month |

**The twist:** the game is never the same twice, because an AI writes it around *your* money and *your* city.

## Play anywhere

Pick where you study. The currency, prices, foods, delivery apps, visa office and the AI's stories all follow:

| | | |
|---|---|---|
| 🇲🇾 Penang (MYR) | 🇬🇧 London (GBP) | 🇺🇸 New York (USD) |
| 🇩🇪 Berlin (EUR) | 🇦🇺 Melbourne (AUD) | 🇨🇦 Toronto (CAD) |
| 🇯🇵 Tokyo (JPY) | 🇰🇷 Seoul (KRW) | 🇹🇷 Istanbul (TRY) |
| 🇮🇳 Bangalore (INR) | 🇦🇪 Dubai (AED) | |

Some examples:
- **Seoul:** chimaek with friends, Baemin, ARC renewal.
- **London:** a chippy, Deliveroo, a visa extension plus the Immigration Health Surcharge.

The engine converts its base prices with a local price factor, so the game stays balanced in every currency. A careful player wins about 90–97% in every city.

## Where the AI is (it runs the game, not a side chat)

Four AI roles, each returning **structured JSON that drives the UI**:

1. **Budget Planner** (`/api/plan`): splits your allowance into 7 buckets with Penang prices and tips for that exact amount.
2. **Game Master** (`/api/event`): writes the next event cards from your current wallet, fund, stress, energy and recent choices. Low on money? It brings temptations *and* ways to earn. Stressed? Social invitations that cost money.
3. **Crisis Advisor** (`/api/advise`): when a shock is coming, it writes 3 recovery plans from your numbers (use the fund, extra shifts, instalments).
   - **Tool use:** every plan is run through `simulate_plan`, the game's own month simulator, which checks whether you can still reach day 30.
   - **Agent loop:** if no plan survives, the advisor gets the simulation results and revises its plans.
4. **Coach** (`/api/coach`): at the end, reads your whole month and gives an honest review with real-life tips.

**Prices that fit you:** every AI prompt includes your price level, so a RM 400 student and a RM 1,500 student get different worlds.

**The player never waits for the AI.** The browser asks for cards and crisis plans a few days ahead (`lib/ai-director.ts`).

**AI output is never trusted blindly:**
- Every reply is parsed and checked.
- Amounts are clamped to sane ranges.
- Budget buckets always add up to the allowance, and the emergency fund never drops below 10%.
- Crisis plans must pay the full cost.

If the AI is busy, the game falls back to a hand-written deck and built-in plans, so it is always playable.

### Models used (all free)

| Order | Provider | Model |
|---|---|---|
| 1 | Google Gemini API (free tier) | `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-3.5-flash`, `gemini-flash-latest` |
| 2 | OpenRouter (free models) | `nvidia/nemotron-3.5-super-vl:free`, `recursive/flint-v1.1:free`, `openrouter/free`, and others |

The client tries them in order and moves on when one is busy (HTTP 429) or slow.

## Scoring

- **Lose:** the wallet and the fund are both empty (**broke**), or stress reaches 100 (**burnout**).
- **Win:** reach day 30.
- **Points:** money kept (wallet + fund + savings) × 2, plus calm (100 − stress) × 3, plus energy.
- **Stars:**
  - ★★★ keep 25% of the allowance with stress under 60
  - ★★ keep 10%
  - ★ survive

**Balance was tested by simulating thousands of runs:**
- A careful player wins about 88–93% of the time.
- A random player wins about 20–45%.
- Always taking the cheapest daily option wins only about 17–26% of the time, and always paying for the easy one about 62–74%, even with good choices on the event cards. Mixing them is safer. That is the lesson: balance.

## Tech

- **Next.js 16** (App Router), **React 19**, **TypeScript**, **Tailwind CSS 4**, deployed on **Vercel**.
- **Game engine** (`lib/engine.ts`): pure functions, testable without a browser.
- **Event deck:** 20 hand-written Penang cards (`lib/deck.ts`).
- **AI client** (`lib/ai.ts`): provider and model fallback chain with timeouts and JSON checking.

### Run it locally

```bash
npm install
npm run dev        # http://localhost:3000
```

Optional keys go in `.env.local`. Never commit them. Without keys the game still runs, using the deck and the built-in plans.

```
GEMINI_API_KEY=...
OPENROUTER_API_KEY=...
```

## Known limits

- Free AI tiers can be slow or rate-limited at busy times. The game then uses its own deck and plans, so the cards are less personal.
- Prices are realistic for Penang students but simplified. Rent is assumed to be paid separately.
- One month, one player. No saved progress.

## How we worked

We followed an **incremental model** (see [`docs/PLAN.md`](docs/PLAN.md)). Each increment ended playable and deployed:

0. Setup
1. Core game loop
2. AI Game Master and Crisis Advisor
3. Design and sound
4. AI Coach

An AI coding assistant helped us write code, as the LARPATHON rules allow.

**Team:**
- **Bekhzodbek Akhmadaliev:** AI integration, backend, game engine
- **Salma Gulzari:** frontend (game screen, start screen, end screen), testing the game in every city, Vercel deployment
