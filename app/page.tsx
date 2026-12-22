"use client";

import { useState } from "react";
import BudgetSetup from "@/components/budget-setup";
import Game from "@/components/game";
import type { BudgetPlan } from "@/lib/types";

// Home: the Budget Planner first, then the 30-day game with that plan.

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
        <Game plan={plan} onExit={() => setPlan(null)} />
      ) : (
        <BudgetSetup onStart={setPlan} />
      )}
    </main>
  );
}
