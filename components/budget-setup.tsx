"use client";

import { useEffect, useRef, useState } from "react";
import CalendarSheet from "@/components/calendar-sheet";
import { allowanceLimits, DEFAULT_PLACE, formatMoney, PLACES, placeById } from "@/lib/places";
import type { BucketId, BudgetPlan } from "@/lib/types";

// Start-of-month screen: the player picks where they study (and so the currency), types their
// allowance (or skips for that place's demo student),
// the Budget Planner agent splits it, and the player starts the month with that plan.

const COLORS: Record<BucketId, string> = {
  food: "bg-[#e39a2d]",
  transport: "bg-[#3f86c6]",
  fun: "bg-[#d8608f]",
  phone: "bg-[#8b6cc9]",
  study: "bg-[#7f93a3]",
  fund: "bg-[#2f9c64]",
  savings: "bg-[#9bc53d]",
};

const LOADING_LINES = [
  "Checking local food prices…",
  "Counting bus fares to campus…",
  "Putting money aside for the visa…",
  "Planning for a surprise hospital visit…",
  "Squeezing out some savings…",
];


export default function BudgetSetup({ onStart }: { onStart?: (plan: BudgetPlan) => void }) {
  const [placeId, setPlaceId] = useState(DEFAULT_PLACE.id);
  const place = placeById(placeId);
  const { min: MIN_ALLOWANCE, max: MAX_ALLOWANCE } = allowanceLimits(place);
  const DEMO_ALLOWANCE = place.demo;
  const money = (n: number) => formatMoney(n, place);
  const symbol = new Intl.NumberFormat(place.locale, { style: "currency", currency: place.currency }).formatToParts(0).find((x) => x.type === "currency")?.value ?? place.currency;
  const [input, setInput] = useState("");
  const [plan, setPlan] = useState<BudgetPlan | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [line, setLine] = useState(0);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!loading) return;
    const t = setInterval(() => setLine((l) => (l + 1) % LOADING_LINES.length), 1800);
    return () => clearInterval(t);
  }, [loading]);

  useEffect(() => () => controller.current?.abort(), []);

  const typed = input.trim() === "" ? null : Number(input);
  const inputError =
    typed !== null && (!Number.isFinite(typed) || typed < MIN_ALLOWANCE || typed > MAX_ALLOWANCE)
      ? `Enter an amount between ${money(MIN_ALLOWANCE)} and ${money(MAX_ALLOWANCE)}.`
      : null;

  async function makePlan(useDemo: boolean) {
    if (loading || (!useDemo && (inputError || typed === null))) return;
    controller.current?.abort();
    const ctrl = new AbortController();
    controller.current = ctrl;
    setLoading(true);
    setLine(0);
    setError(null);
    setWarning(null);
    try {
      const res = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ allowance: useDemo ? null : typed, place: place.id }),
        signal: ctrl.signal,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.plan) throw new Error(data.error ?? "Could not make a plan. Please try again.");
      setPlan(data.plan);
      setWarning(data.warning ?? null);
      if (useDemo) setInput("");
    } catch (err) {
      if ((err as Error).name !== "AbortError") setError((err as Error).message);
    } finally {
      if (controller.current === ctrl) setLoading(false);
    }
  }

  return (
    <section className="mx-auto w-full max-w-3xl">
      <CalendarSheet left="Payday" right="30 days to go">
<label className="block">
          <span className="font-semibold">Where do you study?</span>
          <select
            value={placeId}
            onChange={(e) => {
              setPlaceId(e.target.value);
              setPlan(null);
              setInput("");
            }}
            disabled={loading}
            className="mt-2 block w-full rounded-full border border-line bg-well px-5 py-3 text-lg font-semibold focus:border-link focus:ring-2 focus:ring-link sm:w-auto"
          >
            {PLACES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.flag} {p.city}, {p.country} ({p.currency})
              </option>
            ))}
          </select>
        </label>
        <h2 className="mt-6 text-2xl font-bold sm:text-3xl">How much do you get this month?</h2>
        <p className="mt-2 max-w-[60ch] text-soft">
          Your monthly allowance after rent. Our AI planner splits it so you survive all 30 days.
        </p>

        <form
          className="mt-5 flex flex-col gap-3 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            makePlan(false);
          }}
        >
          <label className="flex flex-1 items-center gap-2 rounded-full border border-line bg-well px-6 focus-within:border-link focus-within:ring-2 focus-within:ring-link">
            <span className="text-lg font-semibold text-soft">{symbol}</span>
            <input
              inputMode="decimal"
              placeholder={String(DEMO_ALLOWANCE)}
              value={input}
              onChange={(e) => setInput(e.target.value.replace(/[^\d.]/g, ""))}
              disabled={loading}
              aria-label={`Monthly allowance in ${place.currency}`}
              aria-invalid={!!inputError}
              aria-describedby={inputError ? "allowance-error" : undefined}
              className="w-full bg-transparent py-3 text-xl font-semibold tabular-nums outline-none placeholder:font-normal placeholder:text-soft"
            />
          </label>
          <button
            type="submit"
            disabled={loading || !!inputError || typed === null}
            className="press rounded-full bg-action px-6 py-3 text-lg font-semibold text-action-ink hover:bg-action-hover disabled:cursor-not-allowed disabled:bg-well disabled:text-soft"
          >
            Plan my month
          </button>
        </form>
        {inputError && (
          <p id="allowance-error" className="mt-2 font-medium text-bad">
            {inputError}
          </p>
        )}
        <button
          type="button"
          onClick={() => makePlan(true)}
          disabled={loading}
          className="mt-3 min-h-11 text-left font-medium text-link underline underline-offset-4 disabled:opacity-50"
        >
          Skip and use the {money(DEMO_ALLOWANCE)} demo student
        </button>

        {loading && (
          <div className="mt-5 flex items-center gap-3 rounded-2xl bg-well p-4" role="status">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-link border-t-transparent" />
            <span>{LOADING_LINES[line]}</span>
          </div>
        )}

        {error && !loading && (
          <p className="mt-5 rounded-2xl bg-well p-4 font-medium text-bad" role="alert">
            {error}
          </p>
        )}

        {plan && !loading && (
          <div className="mt-6 border-t border-line pt-6">
            <p className="text-soft">{plan.isDemo ? "The demo student can spend" : "You can spend"}</p>
            <p className="text-5xl leading-tight font-bold tracking-tight tabular-nums">
              {money(plan.dailyBudget)} <span className="text-2xl">a day</span>
            </p>
            <p className="mt-2 text-soft">
              From {money(plan.allowance)} for the month in {place.city}, {plan.source === "ai" ? "split by the AI planner" : "using the standard split"}.
            </p>

            <div className="mt-5 flex h-5 gap-0.5 overflow-hidden rounded-full" aria-hidden>
              {plan.buckets.map((b) => (
                <div key={b.id} className={COLORS[b.id]} style={{ width: `${(b.amount / plan.allowance) * 100}%` }} />
              ))}
            </div>

            <ul className="mt-3 divide-y divide-line">
              {plan.buckets.map((b) => (
                <li key={b.id} className="grid grid-cols-[auto_1fr_auto] items-baseline gap-x-3 py-3">
                  <span className={`h-3 w-3 rounded-full ${COLORS[b.id]}`} />
                  <span className="font-semibold">{b.label}</span>
                  <span className="font-semibold tabular-nums">{money(b.amount)}</span>
                  <p className="col-start-2 text-soft">{b.why}</p>
                </li>
              ))}
            </ul>

            <h3 className="mt-5 text-lg font-bold">Why this split</h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              {plan.reasons.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>

            {warning && <p className="mt-4 text-soft">{warning}</p>}

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => onStart?.(plan)}
                className="flex-1 press rounded-full bg-action px-6 py-3 text-lg font-semibold text-action-ink hover:bg-action-hover"
              >
                Start the month
              </button>
              <button
                type="button"
                onClick={() => makePlan(plan.isDemo)}
                className="press rounded-full bg-well px-6 py-3 font-semibold hover:bg-well-hover"
              >
                Plan again
              </button>
            </div>
          </div>
        )}
      </CalendarSheet>
    </section>
  );
}
