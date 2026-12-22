"use client";

import { useState } from "react";
import BudgetSetup from "@/components/budget-setup";
import type { BudgetPlan } from "@/lib/types";

// Temporary home page: Budget Planner first. The game screen (Increment 1, Salma) takes over
// after "Start the month".

export default function Home() {
  const [plan, setPlan] = useState<BudgetPlan | null>(null);

  return (
    <main className="min-h-dvh bg-[radial-gradient(ellipse_at_top,_#1e293b,_#020617_70%)] px-4 py-10 sm:py-16">
      <header className="mx-auto mb-8 max-w-xl text-center">
        <h1 className="text-4xl font-black tracking-tight text-white sm:text-5xl">
          Broke Till <span className="text-amber-300">Friday</span>
        </h1>
        <p className="mt-3 text-slate-400">
          Survive one month as an international student in Penang. Daily costs, friends, and the
          surprises nobody budgets for: visa renewal, a KMC visit, a dead laptop.
        </p>
      </header>

      {plan ? (
        <section className="mx-auto max-w-xl rounded-3xl border border-white/10 bg-slate-900/80 p-8 text-center text-slate-100">
          <p className="text-sm text-slate-400">Day 1 of 30</p>
          <p className="mt-2 text-2xl font-bold">
            Wallet RM {plan.allowance - plan.fundTarget - plan.savings} · Emergency fund RM {plan.fundTarget}
          </p>
          <p className="mt-2 text-slate-400">The game screen is coming in the next increment.</p>
          <button
            onClick={() => setPlan(null)}
            className="mt-6 rounded-2xl border border-white/15 px-5 py-2 text-sm hover:bg-white/5"
          >
            ← Back to the plan
          </button>
        </section>
      ) : (
        <BudgetSetup onStart={setPlan} />
      )}
    </main>
  );
}
