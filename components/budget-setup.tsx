"use client";

import { useEffect, useRef, useState } from "react";
import { DEMO_ALLOWANCE, MAX_ALLOWANCE, MIN_ALLOWANCE } from "@/lib/budget";
import type { BucketId, BudgetPlan } from "@/lib/types";

// Start-of-month screen: the player types their allowance (or skips for the RM 400 demo),
// the Budget Planner agent splits it, and the player starts the month with that plan.

const COLORS: Record<BucketId, string> = {
  food: "bg-amber-400",
  transport: "bg-sky-400",
  fun: "bg-pink-400",
  phone: "bg-violet-400",
  study: "bg-indigo-400",
  fund: "bg-emerald-500",
  savings: "bg-teal-300",
};

const LOADING_LINES = [
  "Checking mamak prices…",
  "Counting bus fares to campus…",
  "Putting money aside for the visa…",
  "Planning for a surprise KMC visit…",
  "Squeezing out some savings…",
];

const rm = (n: number) => `RM ${n.toLocaleString("en-MY", { maximumFractionDigits: 2 })}`;

export default function BudgetSetup({ onStart }: { onStart?: (plan: BudgetPlan) => void }) {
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
      ? `Enter an amount between RM ${MIN_ALLOWANCE} and RM ${MAX_ALLOWANCE.toLocaleString()}.`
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
        body: JSON.stringify({ allowance: useDemo ? null : typed }),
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
    <section className="mx-auto w-full max-w-xl rounded-3xl border border-white/10 bg-slate-900/80 p-6 text-slate-100 shadow-2xl backdrop-blur sm:p-8">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-300">Day 0 · Payday</p>
      <h2 className="mt-2 text-2xl font-bold sm:text-3xl">How much do you get this month?</h2>
      <p className="mt-1 text-sm text-slate-400">
        Your monthly allowance after rent. Our AI planner splits it so you survive all 30 days.
      </p>

      <form
        className="mt-5 flex flex-col gap-3 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          makePlan(false);
        }}
      >
        <label className="flex flex-1 items-center gap-2 rounded-2xl border border-white/15 bg-slate-950 px-4 focus-within:border-amber-300">
          <span className="font-semibold text-slate-400">RM</span>
          <input
            inputMode="decimal"
            placeholder={String(DEMO_ALLOWANCE)}
            value={input}
            onChange={(e) => setInput(e.target.value.replace(/[^\d.]/g, ""))}
            disabled={loading}
            aria-label="Monthly allowance in RM"
            aria-invalid={!!inputError}
            className="w-full bg-transparent py-3 text-lg outline-none placeholder:text-slate-600"
          />
        </label>
        <button
          type="submit"
          disabled={loading || !!inputError || typed === null}
          className="rounded-2xl bg-amber-400 px-5 py-3 font-semibold text-slate-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Plan my month
        </button>
      </form>
      {inputError && <p className="mt-2 text-sm text-rose-300">{inputError}</p>}
      <button
        type="button"
        onClick={() => makePlan(true)}
        disabled={loading}
        className="mt-3 text-sm text-slate-400 underline-offset-4 hover:text-slate-200 hover:underline disabled:opacity-40"
      >
        Skip: use the RM {DEMO_ALLOWANCE} demo student
      </button>

      {loading && (
        <div className="mt-6 flex items-center gap-3 rounded-2xl bg-slate-800/70 p-4" role="status">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-amber-300 border-t-transparent" />
          <span className="text-sm text-slate-300">{LOADING_LINES[line]}</span>
        </div>
      )}

      {error && !loading && (
        <div className="mt-6 rounded-2xl border border-rose-400/40 bg-rose-950/40 p-4 text-sm text-rose-200">{error}</div>
      )}

      {plan && !loading && (
        <div className="mt-6 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-sm text-slate-400">{plan.isDemo ? "Demo student · " : ""}Daily budget</p>
              <p className="text-4xl font-bold text-amber-300">
                {rm(plan.dailyBudget)}
                <span className="text-base font-medium text-slate-400"> / day</span>
              </p>
            </div>
            <span className="rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-400">
              {plan.source === "ai" ? "✨ Planned by AI" : "Standard split"} · {rm(plan.allowance)} / month
            </span>
          </div>

          <div className="flex h-4 overflow-hidden rounded-full bg-slate-800" aria-hidden>
            {plan.buckets.map((b) => (
              <div
                key={b.id}
                className={`${COLORS[b.id]} transition-all duration-700`}
                style={{ width: `${(b.amount / plan.allowance) * 100}%` }}
              />
            ))}
          </div>

          <ul className="grid gap-2 sm:grid-cols-2">
            {plan.buckets.map((b) => (
              <li key={b.id} className="rounded-2xl bg-slate-800/60 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-sm font-medium">
                    <span className={`h-2.5 w-2.5 rounded-full ${COLORS[b.id]}`} />
                    {b.label}
                  </span>
                  <span className="text-sm font-semibold">{rm(b.amount)}</span>
                </div>
                <p className="mt-1 text-xs text-slate-400">{b.why}</p>
              </li>
            ))}
          </ul>

          <ul className="space-y-1.5 rounded-2xl border border-emerald-400/20 bg-emerald-950/30 p-4 text-sm text-emerald-100">
            {plan.reasons.map((r, i) => (
              <li key={i}>💡 {r}</li>
            ))}
          </ul>

          {warning && <p className="text-xs text-amber-200/80">{warning}</p>}

          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => onStart?.(plan)}
              className="flex-1 rounded-2xl bg-emerald-500 px-5 py-3 font-semibold text-slate-950 transition hover:bg-emerald-400"
            >
              Start the month →
            </button>
            <button
              type="button"
              onClick={() => makePlan(plan.isDemo)}
              className="rounded-2xl border border-white/15 px-5 py-3 text-sm text-slate-300 transition hover:bg-white/5"
            >
              Re-plan
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
