// The first question of each day. Every day has its own situation, so no question repeats in a
// month. The choices always run cheap → middle → easy: saving money costs energy, comfort costs
// money. The cheapest one always costs 4, which is what simulatePlan counts on (SURVIVAL_PER_DAY).

import { DAYS } from "./budget";
import type { Place } from "./places";
import type { Choice } from "./types";

type Option = { label: string; note?: string; use?: "cheapEat" | "delivery"; e: [money: number, energy: number, stress: number] };
type Situation = { id: string; title: string; story: string; options: [Option, Option, Option] };

export type Morning = { id: string; title: string; story: string; choices: Choice[] };

const o = (label: string, e: Option["e"], note?: string): Option => ({ label, e, note });
/** The city's own cheap eat ("Mamak with friends") or delivery app ("Order Grab Food"). */
const cheapEat = (e: Option["e"]): Option => ({ label: "", use: "cheapEat", e });
const delivery = (e: Option["e"]): Option => ({ label: "", use: "delivery", e });

const FIRST: Situation = {
  id: "first-day", title: "First day of the month",
  story: "Your wallet is full and your kitchen shelf is empty. How do you start?",
  options: [
    o("Buy basics and cook", [-4, -10, 0], "A slow start, but a cheap one."),
    cheapEat([-8, 0, -4]),
    delivery([-15, 4, -8]),
  ],
};

const LAST: Situation = {
  id: "last-day", title: "One day to payday",
  story: "Tomorrow the allowance arrives. You only have to get through today.",
  options: [
    o("Cook whatever is left", [-4, -10, -2], "Rice, one egg and a lot of pride."),
    cheapEat([-8, 0, -5]),
    o("Celebrate a day early", [-16, 4, -9], "It tastes great. It is also today's money, not tomorrow's."),
  ],
};

/** Days 2-29, week by week. The order inside a week is shuffled for every run. */
const WEEKS: Situation[][] = [
  [
    {
      id: "overslept", title: "You overslept",
      story: "The alarm lost. Class starts in 25 minutes and you haven't eaten.",
      options: [
        o("Eat toast on the run, cook tonight", [-4, -11, 2], "You make it, out of breath."),
        o("Buy a bun and coffee on campus", [-7, -2, -2], "Two minutes late, but fed."),
        o("Take a ride and get breakfast", [-16, 5, -7], "On time and full. Your wallet noticed."),
      ],
    },
    {
      id: "new-classmates", title: "Lunch with new classmates",
      story: "People from your course are going for lunch and ask if you're coming.",
      options: [
        o("Bring a lunchbox and sit with them", [-4, -10, -2], "Nobody minds. One of them asks for the recipe."),
        cheapEat([-8, 0, -5]),
        o("Join them at the nice café", [-16, 3, -9], "Good company, small portions."),
      ],
    },
    {
      id: "nine-to-six", title: "Classes from nine to six",
      story: "There is one short break all day, and you'll be hungry well before it.",
      options: [
        o("Get up early and pack two meals", [-4, -12, 0], "Five in the morning is a strange time to fry rice."),
        o("Eat at the campus canteen", [-8, 0, -3], "Same tray as yesterday, still filling."),
        o("Snacks all day, delivery at night", [-15, 5, -8], "Small buys add up quietly."),
      ],
    },
    {
      id: "coffee-habit", title: "Coffee is becoming a habit",
      story: "You can't open a textbook without a cup any more. Where does today's come from?",
      options: [
        o("Make it at home and bring a flask", [-4, -9, 1], "Not as good. Much cheaper."),
        o("One cup from the campus stall", [-7, -1, -3], "One cup, not three."),
        o("Study in a café all afternoon", [-14, 4, -9], "You paid for the chair as much as the coffee."),
      ],
    },
    {
      id: "free-day", title: "A day with no classes",
      story: "Nothing on the timetable. The whole day is yours, and so is the spending.",
      options: [
        o("Walk in the park, cook at home", [-4, -10, -3], "Free sunshine counts."),
        cheapEat([-9, 0, -5]),
        o("Spend the day at the mall", [-17, 3, -9], "You went in for one thing."),
      ],
    },
    {
      id: "missing-food", title: "Someone ate your food",
      story: "Your labelled box in the shared fridge is empty. It was today's lunch.",
      options: [
        o("Cook again from scratch", [-4, -11, 3], "You also buy a marker and write your name bigger."),
        o("Get a cheap rice plate nearby", [-8, -1, -2], "Problem solved for now."),
        delivery([-15, 4, -7]),
      ],
    },
    {
      id: "missed-bus", title: "You missed the bus",
      story: "It pulled away as you reached the stop. The next one is in 40 minutes.",
      options: [
        o("Walk there, eat at home later", [-4, -12, 1], "Your legs did the paying today."),
        o("Wait with a snack and your notes", [-7, -2, -1], "You read a whole chapter at the stop."),
        o("Call a ride and eat out", [-15, 5, -6], "Fast, dry and expensive."),
      ],
    },
  ],
  [
    {
      id: "study-spot", title: "Too loud to study",
      story: "Your neighbours are having a long, happy party. You need somewhere quiet to work.",
      options: [
        o("Cook early, then use the library", [-4, -11, -1], "Quiet, free and a little cold."),
        o("Buy a drink and sit in the canteen", [-7, -1, -3], "Quiet enough after eight."),
        o("Work from a café until it closes", [-15, 3, -9], "You finish the chapter and two cakes."),
      ],
    },
    {
      id: "busy-kitchen", title: "The kitchen is full",
      story: "Four people are waiting for two stoves and you're already hungry.",
      options: [
        o("Wait your turn and cook late", [-4, -11, 1], "Dinner at ten is still dinner."),
        cheapEat([-8, 1, -4]),
        delivery([-15, 5, -8]),
      ],
    },
    {
      id: "split-groceries", title: "Split the groceries?",
      story: "Your roommate suggests sharing food costs. Your roommate also cooks very badly.",
      options: [
        o("Share, and you do the cooking", [-4, -12, -2], "Cheaper for both. You are the chef now."),
        o("Share, and take turns", [-7, -4, -2], "Tuesday's soup was brave."),
        o("Say no and order your own", [-15, 5, -6], "Peace has a delivery fee."),
      ],
    },
    {
      id: "homesick", title: "You miss food from home",
      story: "You smell a dish in the corridor that your family makes. Now you can't think of anything else.",
      options: [
        o("Video-call home and cook it", [-4, -10, -5], "It isn't the same, but it's close."),
        o("Share a small plate with a friend", [-9, 0, -5], "Half a plate, all the memories."),
        o("Go to the restaurant that does it right", [-18, 4, -11], "Worth it. You check your balance on the way out anyway."),
      ],
    },
    {
      id: "empty-fridge", title: "Half an onion",
      story: "That is everything in your side of the fridge.",
      options: [
        o("Walk to the far, cheap market", [-4, -12, 0], "Heavy bags, light receipt."),
        o("Buy a few things at the corner shop", [-9, -4, -1], "Close by, and priced like it."),
        delivery([-15, 4, -8]),
      ],
    },
    {
      id: "late-lab", title: "The lab runs late",
      story: "It's nearly nine, your experiment still isn't done and most kitchens are closing.",
      options: [
        o("Go home and cook anyway", [-4, -12, 2], "You eat standing up."),
        cheapEat([-8, 0, -4]),
        o("Order to the lab", [-14, 4, -7], "Your lab partner takes some of your fries."),
      ],
    },
    {
      id: "feed-envy", title: "Everyone is eating out",
      story: "Your feed is all brunches and rooftop dinners. Your lunch is a plain sandwich.",
      options: [
        o("Put the phone away and eat it", [-4, -8, 2], "It was a good sandwich, actually."),
        o("Ask a friend out for something cheap", [-8, 0, -5], "Better than scrolling."),
        o("Book the brunch", [-17, 4, -9], "The photo looks great."),
      ],
    },
  ],
  [
    {
      id: "past-halfway", title: "More than halfway",
      story: "You open your bank app and count the days left. What is today going to be?",
      options: [
        o("A strict day: cook and stay in", [-4, -9, 2], "Boring days are what savings are made of."),
        o("A normal day, no extras", [-8, -1, -3], "On plan."),
        o("A treat for getting this far", [-15, 5, -9], "Nice. Just not every day."),
      ],
    },
    {
      id: "two-for-one", title: "Two meals for one price",
      story: "A new place near campus has an opening offer. It's only a deal if you wanted it.",
      options: [
        o("Walk past and cook", [-4, -10, 1], "The cheapest offer is the one you skip."),
        o("Split it with a friend", [-7, 1, -4], "Now it really is half price."),
        o("Take both meals yourself", [-13, 4, -7], "Lunch and dinner, technically."),
      ],
    },
    {
      id: "sore-throat", title: "A scratchy throat",
      story: "Not sick, not well. Your body would like something warm.",
      options: [
        o("Make soup and go to class", [-4, -12, 0], "The soup helps. The stairs don't."),
        o("Get hot soup from a stall", [-8, 1, -3], "Exactly what you needed."),
        o("Stay in bed, order food and medicine", [-17, 8, -7], "You feel human by evening."),
      ],
    },
    {
      id: "friend-visiting", title: "A friend is in town",
      story: "An old friend is passing through for one day and wants to see how you live.",
      options: [
        o("Cook for the two of you", [-4, -13, -5], "They say your cooking has improved. A lot."),
        cheapEat([-10, 0, -6]),
        o("Show them the best of the city", [-18, 1, -12], "A great day. You paid for most of it."),
      ],
    },
    {
      id: "library-day", title: "A long day in the library",
      story: "Three readings and one seat by the window. Leave for food and you lose the seat.",
      options: [
        o("Bring food and stay until closing", [-4, -12, 1], "Your seat, your rules."),
        o("Take a quick canteen break", [-8, -1, -3], "The seat was gone. The floor is fine."),
        o("Give up the seat for a proper meal", [-14, 5, -8], "The readings are still there tomorrow."),
      ],
    },
    {
      id: "leftovers", title: "Day-old leftovers",
      story: "There's a box of yesterday's rice in the fridge. It's fine. It's just not exciting.",
      options: [
        o("Fry it up with an egg", [-4, -8, 1], "Fried rice was invented for this."),
        o("Add a side from the stall", [-7, -2, -3], "Now it's a meal."),
        delivery([-15, 4, -8]),
      ],
    },
    {
      id: "no-lunch-break", title: "No time for lunch",
      story: "Two meetings and a class sit right on top of lunch. Skipping it always ends badly.",
      options: [
        o("Pack something before you leave", [-4, -11, 0], "Eaten in a corridor, but eaten."),
        o("Buy a sandwich between meetings", [-8, -1, -2], "Four bites, one minute."),
        o("Skip it, then order a big dinner", [-16, 3, -6], "Hungry people order too much."),
      ],
    },
  ],
  [
    {
      id: "last-stretch", title: "The last stretch",
      story: "Payday is close enough to see. This is the week when most budgets break.",
      options: [
        o("Plan every meal until payday", [-4, -10, -2], "A list on the fridge. It feels like control."),
        o("Keep going as you are", [-8, 0, -3], "Steady."),
        o("Stop counting for one day", [-16, 5, -9], "Lovely. Start counting again tomorrow."),
      ],
    },
    {
      id: "rice-and-eggs", title: "Rice and eggs again",
      story: "You've cooked the same dinner so often that the pan knows the way.",
      options: [
        o("Cook it again with new spices", [-4, -10, 1], "Almost a different dish."),
        cheapEat([-8, 0, -4]),
        delivery([-15, 4, -9]),
      ],
    },
    {
      id: "farewell", title: "A classmate is leaving",
      story: "Someone from your course flies home for good tomorrow. Everyone is meeting tonight.",
      options: [
        o("Bring something you cooked", [-4, -13, -5], "It's the first plate to be empty."),
        o("Go for one drink", [-8, -2, -5], "You stay for the good stories."),
        o("Stay for the whole dinner", [-17, 0, -12], "You split the bill evenly. You had the soup."),
      ],
    },
    {
      id: "midnight-deadline", title: "Due at midnight",
      story: "The essay is half written and the kitchen is calling you away from it.",
      options: [
        o("Cook fast, then write", [-4, -13, 2], "Submitted at 11:52."),
        o("Eat something simple at your desk", [-7, -4, 0], "Crumbs in the keyboard, words on the page."),
        delivery([-15, 3, -8]),
      ],
    },
    {
      id: "friends-got-paid", title: "Your friends got paid early",
      story: "They want to celebrate tonight. Your own allowance is still days away.",
      options: [
        o("Invite them over and cook", [-4, -13, -3], "They bring dessert. You win."),
        o("Join them, order small", [-9, 0, -5], "Nobody looked at your plate."),
        o("Order like you got paid too", [-18, 3, -10], "You did not get paid too."),
      ],
    },
    {
      id: "small-win", title: "A good mark",
      story: "Your assignment came back with the best grade you've had here. That deserves something.",
      options: [
        o("Tell your family and cook something nice", [-4, -9, -5], "They're louder about it than you are."),
        cheapEat([-9, 1, -6]),
        o("Take yourself out for dinner", [-16, 4, -10], "A table for one and a very good dessert."),
      ],
    },
    {
      id: "coin-jar", title: "The coin jar",
      story: "You tip your spare coins onto the bed and count them. It's more than you thought.",
      options: [
        o("Put it aside and cook as usual", [-4, -10, -1], "Future you says thanks."),
        o("Spend a little on lunch", [-8, 0, -4], "Paid entirely in small change."),
        o("Spend it all today", [-14, 4, -7], "The jar is very quiet now."),
      ],
    },
  ],
];

type Condition = { day: number; stress: number; energy: number; perDay: number; dailyBudget: number; afterShock: boolean };

/** Replace the planned situation when the player's month calls for it. Each appears once. */
const REACTIONS: { when: (c: Condition) => boolean; situation: Situation }[] = [
  {
    when: (c) => c.afterShock,
    situation: {
      id: "after-emergency", title: "The day after",
      story: "Yesterday's emergency is dealt with, but the plan you made on day one no longer fits. How do you restart?",
      options: [
        o("Cut back hard and cook", [-4, -10, -1], "Doing something about it helps."),
        o("Eat simply and redo the numbers", [-7, -2, -4], "It's tight, but now you know how tight."),
        o("Comfort first, numbers tomorrow", [-16, 5, -10], "Understandable. Tomorrow comes, though."),
      ],
    },
  },
  {
    when: (c) => c.energy <= 25,
    situation: {
      id: "running-on-empty", title: "You're running on empty",
      story: "You fell asleep on the bus and missed your stop. If your energy hits zero, you'll end up seeing a doctor.",
      options: [
        o("Push through and cook", [-4, -10, 1], "The onions weren't the only reason you cried."),
        o("Eat something easy and go to bed early", [-8, 3, -3], "Lights out at nine."),
        o("Order food and rest all day", [-15, 8, -7], "You needed that."),
      ],
    },
  },
  {
    when: (c) => c.stress >= 75,
    situation: {
      id: "too-much", title: "Everything feels like too much",
      story: "You snapped at someone over a spoon. If your stress hits 100, the month is over.",
      options: [
        o("Cook slowly with music on", [-4, -9, -4], "Chopping things helps."),
        cheapEat([-8, 0, -7]),
        o("Take the day off and treat yourself", [-16, 4, -12], "You remember what a day off feels like."),
      ],
    },
  },
  {
    when: (c) => c.perDay < c.dailyBudget * 0.7,
    situation: {
      id: "thin-wallet", title: "Your card gets a second look",
      story: "You check your balance before you pay, then check it again. There's less per day than you planned.",
      options: [
        o("Cook, and spend on nothing else", [-4, -10, 0], "One cheap day buys back a little room."),
        o("Find the cheapest hot meal around", [-6, -3, -1], "The portion is small. So is the price."),
        o("Look away and tap the card", [-14, 4, -5], "It went through. This time."),
      ],
    },
  },
];

const ALL = [FIRST, LAST, ...WEEKS.flat(), ...REACTIONS.map((r) => r.situation)];

/** The situation for each day of a run: fixed first and last days, shuffled weeks between. */
export function planMornings(): string[] {
  const middle = WEEKS.flatMap((week) => {
    const w = week.map((s) => s.id);
    for (let i = w.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [w[i], w[j]] = [w[j], w[i]];
    }
    return w;
  });
  return [FIRST.id, ...middle, LAST.id];
}

/** Which situation opens this day: a reaction to how the month is going, or the planned one. */
export function morningId(planned: string[], seen: string[], c: Condition): string {
  if (c.day > 1 && c.day < DAYS) {
    const reaction = REACTIONS.find((r) => !seen.includes(r.situation.id) && r.when(c));
    if (reaction) return reaction.situation.id;
  }
  return planned[c.day - 1] ?? LAST.id;
}

export function morningById(id: string, p: Place): Morning {
  const s = ALL.find((x) => x.id === id) ?? FIRST;
  return {
    id: s.id,
    title: s.title,
    story: s.story,
    choices: s.options.map(({ label, note, use, e: [money, energy, stress] }) => ({
      ...(use ? p[use] : { label, note }),
      effects: { money, energy, stress },
    })),
  };
}
