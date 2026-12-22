"use client";

import { useState } from "react";
import BudgetSetup from "@/components/budget-setup";
import Game from "@/components/game";
import { play } from "@/components/sound";
import SoundToggle from "@/components/sound-toggle";
import ThemeToggle from "@/components/theme-toggle";
import type { BudgetPlan } from "@/lib/types";

// Home: the Budget Planner first, then the 30-day game with that plan.

export default function Home() {
  const [plan, setPlan] = useState<BudgetPlan | null>(null);

  return (
    <main className="min-h-dvh px-4 py-5 sm:py-8">
      <header className="mx-auto mb-6 max-w-3xl">
        <div className="flex items-center justify-between gap-3">
          <h1 className={`leading-tight font-bold tracking-tight ${plan ? "text-xl sm:text-2xl" : "text-3xl sm:text-5xl"}`}>Broke Till Friday</h1>
          <div className="flex shrink-0 items-center gap-2">
            <SoundToggle />
            <ThemeToggle />
          </div>
        </div>
        {!plan && (
          <p className="mt-4 max-w-[60ch] text-lg font-medium">
            Survive one month as an international student, wherever you study. Daily costs, friends,
            and the surprises nobody budgets for: visa renewal, a hospital visit, a dead laptop.
          </p>
        )}
      </header>

      {plan ? (
        <Game plan={plan} onExit={() => setPlan(null)} />
      ) : (
        <BudgetSetup
          onStart={(p) => {
            play("page");
            setPlan(p);
          }}
        />
      )}
    </main>
  );
}
