// Built-in event cards. The AI Game Master writes new ones; these keep the game running
// when the AI is slow or busy. The first choice is the default when the timer runs out.

import { adviceFor, nextCard } from "./ai-director";
import { setAdvisor, type Game } from "./engine";
import type { GameEvent } from "./types";

type Card = Omit<GameEvent, "day">;

export const DECK: Card[] = [
  {
    id: "mamak-1am", theme: "social", kind: "social", title: "🌙 Mamak at 1 AM",
    story: "The group chat explodes: everyone is going to the 24-hour mamak in Bayan Lepas. You have an 8 AM class.",
    choices: [
      { label: "Go, order the full roti set", effects: { money: -12, energy: -15, stress: -12 } },
      { label: "Go, only teh tarik", effects: { money: -3, energy: -12, stress: -8 } },
      { label: "Stay in and sleep", effects: { energy: 6, stress: 4 } },
    ],
  },
  {
    id: "laundry", theme: "housing", kind: "daily", title: "🧺 Out of clean clothes",
    story: "The hostel washing machine is broken again. The dobi downstairs charges per load.",
    choices: [
      { label: "Pay the dobi", effects: { money: -10, stress: -3 } },
      { label: "Hand-wash in the bucket", effects: { energy: -12, stress: 4 } },
    ],
  },
  {
    id: "birthday", theme: "social", kind: "social", title: "🎂 Roommate's birthday",
    story: "Everyone is chipping in for a cake and dinner at a café in Gurney Plaza.",
    choices: [
      { label: "Chip in and join dinner", effects: { money: -25, stress: -10 } },
      { label: "Chip in for the cake only", effects: { money: -8, stress: -3 } },
      { label: "Make a card instead", effects: { energy: -5, stress: 6 } },
    ],
  },
  {
    id: "grab-rain", theme: "weather", kind: "daily", title: "🌧️ Monsoon downpour",
    story: "It's pouring and the bus stop is a 10-minute walk away. Class starts in 20 minutes.",
    choices: [
      { label: "Book a Grab", effects: { money: -11 } },
      { label: "Run for the bus", effects: { energy: -8, stress: 6 } },
      { label: "Skip the class", effects: { stress: 10, energy: 4 } },
    ],
  },
  {
    id: "printing", theme: "study", kind: "daily", title: "🖨️ Assignment printing",
    story: "Your lecturer wants a printed, bound copy of a 40-page report by tomorrow.",
    choices: [
      { label: "Print and bind at the shop", effects: { money: -14, stress: -4 } },
      { label: "Beg the lab printer", effects: { energy: -6, stress: 8 } },
    ],
  },
  {
    id: "data-out", theme: "tech", kind: "daily", title: "📵 Mobile data ran out",
    story: "Your prepaid data is gone and the hostel Wi-Fi only works in the lobby.",
    choices: [
      { label: "Buy a data top-up", effects: { money: -10, stress: -4 } },
      { label: "Live in the lobby tonight", effects: { energy: -6, stress: 6 } },
    ],
  },
  {
    id: "night-market", theme: "food", kind: "social", title: "🏮 Night market",
    story: "Friends drag you to the pasar malam. Char kway teow, cendol and cheap phone cases everywhere.",
    choices: [
      { label: "Eat everything", effects: { money: -18, stress: -12 } },
      { label: "One plate of char kway teow", effects: { money: -7, stress: -6 } },
      { label: "Just walk around", effects: { energy: -4, stress: -2 } },
    ],
  },
  {
    id: "group-project", theme: "study", kind: "daily", title: "📚 Group project crisis",
    story: "Two teammates vanished. The presentation is on Friday and the slides are empty.",
    choices: [
      { label: "Pull an all-nighter", effects: { energy: -22, stress: 6 } },
      { label: "Split it with the one teammate left", effects: { energy: -10, stress: 10 } },
      { label: "Buy coffee and work at a café", effects: { money: -9, energy: -12, stress: -2 } },
    ],
  },
  {
    id: "flatmate-dishes", theme: "housing", kind: "social", title: "🍽️ The dishes again",
    story: "Your housemate hasn't washed a plate in a week. The sink smells and ants have arrived.",
    choices: [
      { label: "Wash everything yourself", effects: { energy: -10, stress: 6 } },
      { label: "Talk to them calmly", effects: { stress: -2, energy: -3 } },
      { label: "Buy paper plates", effects: { money: -6, stress: -3 } },
    ],
  },
  {
    id: "family-call", theme: "family", kind: "social", title: "📞 Call from home",
    story: "Your mum video-calls. She asks if you're eating well and whether you need money. You don't want to worry her.",
    choices: [
      { label: "Say everything is fine", effects: { stress: 6 } },
      { label: "Tell her honestly about the budget", effects: { stress: -10, money: 20 }, note: "She sends a little, and you feel lighter." },
    ],
  },
  {
    id: "shopee-sale", theme: "shopping", kind: "daily", title: "🛒 Shopee 12.12 sale",
    story: "Wireless earbuds at 70% off, only today. Your old ones crackle.",
    choices: [
      { label: "Buy them", effects: { money: -29, stress: -8 } },
      { label: "Add to cart and close the app", effects: { stress: 3 } },
    ],
  },
  {
    id: "gym-invite", theme: "fun", kind: "social", title: "🏸 Badminton invite",
    story: "Classmates booked a court at the sports centre. Court fee is shared.",
    choices: [
      { label: "Play", effects: { money: -6, energy: -8, stress: -12 } },
      { label: "Jog around campus instead", effects: { energy: -8, stress: -6 } },
      { label: "Rest in your room", effects: { energy: 5, stress: 3 } },
    ],
  },
  {
    id: "lost-card", theme: "admin", kind: "daily", title: "🪪 Lost student card",
    story: "Your student card is gone. No card, no library, no exam hall.",
    choices: [
      { label: "Pay for a replacement", effects: { money: -20, stress: -4 } },
      { label: "Search everywhere first", effects: { energy: -10, stress: 8 } },
    ],
  },
  {
    id: "free-food", theme: "food", kind: "social", title: "🍕 Free food at a club event",
    story: "The tech club is giving free pizza if you sit through a 1-hour talk.",
    choices: [
      { label: "Go: free dinner!", effects: { money: 6, energy: -4, stress: -4 }, note: "Saved a meal's worth of money." },
      { label: "Skip it", effects: {} },
    ],
  },
  {
    id: "tutoring", theme: "earning", kind: "daily", title: "💡 Tutoring gig",
    story: "A junior offers to pay you for two hours of programming help this weekend.",
    choices: [
      { label: "Take it", effects: { money: 40, energy: -14, stress: 4 } },
      { label: "Decline, rest instead", effects: { energy: 6 } },
    ],
  },
  {
    id: "durian", theme: "food", kind: "social", title: "🥭 Durian season",
    story: "Your friends want to try Musang King at Balik Pulau. You've never had durian.",
    choices: [
      { label: "Share one", effects: { money: -15, stress: -10 } },
      { label: "Just come for the ride", effects: { energy: -5, stress: -4 } },
      { label: "Hard pass", effects: { stress: 2 } },
    ],
  },
  {
    id: "phone-crack", theme: "tech", kind: "daily", title: "📱 Cracked phone screen",
    story: "Your phone slips out of your pocket on the bus. The screen is spiderwebbed but works.",
    choices: [
      { label: "Screen protector and live with it", effects: { money: -8, stress: 4 } },
      { label: "Ignore it", effects: { stress: 6 } },
    ],
  },
  {
    id: "exam-week", theme: "study", kind: "daily", title: "📝 Midterm tomorrow",
    story: "You haven't opened the textbook. The library closes at 10 PM.",
    choices: [
      { label: "Study late with energy drinks", effects: { money: -6, energy: -16, stress: -4 } },
      { label: "Study until 10 and sleep", effects: { energy: -6, stress: 4 } },
      { label: "Wing it", effects: { energy: 4, stress: 14 } },
    ],
  },
  {
    id: "lend-money", theme: "money", kind: "social", title: "🙏 A friend asks to borrow",
    story: "A classmate asks for RM 30 until \"next week\". He still owes you from last month.",
    choices: [
      { label: "Lend it", effects: { money: -30, stress: 4 } },
      { label: "Say you're tight too", effects: { stress: 5 } },
    ],
  },
  {
    id: "cook-batch", theme: "food", kind: "daily", title: "🥘 Sunday meal prep",
    story: "Tesco has chicken and rice on offer. You could cook for the whole week.",
    choices: [
      { label: "Batch-cook for the week", effects: { money: -18, energy: -12, stress: -6 }, note: "Next days feel easier." },
      { label: "Not today", effects: {} },
    ],
  },
];

/** Topics a card can be about. The AI picks one per card, so the game can keep topics varied. */
export const THEMES = ["food", "transport", "weather", "study", "social", "housing", "family", "earning", "money", "shopping", "health", "tech", "admin", "fun"];

/** Pick an unused card at random; reuse the deck if all have been seen. */
export function pickFromDeck(g: Game): GameEvent {
  const fresh = DECK.filter((c) => !g.deckUsed.includes(c.id!));
  const pool = fresh.length ? fresh : DECK;
  const card = pool[Math.floor(Math.random() * pool.length)];
  return { ...card, day: g.day };
}

/**
 * Today's card. In the browser the AI Game Master's cards come first (fetched ahead of time);
 * the deck fills in whenever the AI has nothing ready. On the server (tests) it is deck only.
 */
export function pickDeckEvent(g: Game): GameEvent {
  return typeof window === "undefined" ? pickFromDeck(g) : nextCard(g, pickFromDeck);
}

// Shock cards use the AI Crisis Advisor's plans when they are ready.
if (typeof window !== "undefined") setAdvisor(adviceFor);
