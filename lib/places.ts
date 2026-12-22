// Where the student lives. The game's base prices are written in Malaysian ringgit (Penang);
// `rate` converts them to the local currency at local student prices
// (rate = local price of a cheap meal out ÷ RM 8, the price of a mamak meal in Penang).

export type Place = {
  id: string;
  flag: string;
  country: string;
  city: string;
  currency: string; // ISO 4217
  locale: string; // for number formatting
  rate: number;
  demo: number; // demo allowance after rent, local currency
  cheapEat: { label: string; note: string };
  delivery: { label: string; note: string };
  visa: { title: string; story: string };
  hospital: { title: string; story: string; sick: string };
  terms: [RegExp, string][]; // swaps for the built-in Penang cards
  hint: string; // local colour for the AI
};

const terms = (eat: string, ride: string, shop: string, spot: string, market: string, fruit: string): [RegExp, string][] => [
  [/the 24-hour mamak in Bayan Lepas/gi, `a late-night ${eat}`],
  [/mamak/gi, eat],
  [/roti canai and teh tarik/gi, "cheap food"],
  [/roti set/gi, "late-night meal"],
  [/teh tarik/gi, "tea"],
  [/Grab Food/g, ride + " delivery"],
  [/Grab/g, ride],
  [/Shopee 12\.12/g, shop + " flash"],
  [/Shopee/g, shop],
  [/Gurney Plaza|Gurney Drive|Gurney|Komtar/g, spot],
  [/pasar malam|night market/gi, market],
  [/char kway teow|cendol/gi, "street food"],
  [/Musang King at Balik Pulau/g, `${fruit} at a farm outside the city`],
  [/durian/gi, fruit],
  [/Durian/g, fruit[0].toUpperCase() + fruit.slice(1)],
  [/Tesco/g, "the supermarket"],
  [/dobi/g, "laundromat"],
  [/Penang/g, "the city"],
];

export const PLACES: Place[] = [
  {
    id: "my-penang", flag: "🇲🇾", country: "Malaysia", city: "Penang", currency: "MYR", locale: "en-MY", rate: 1, demo: 400,
    cheapEat: { label: "🍛 Mamak with friends", note: "Roti canai and teh tarik fix most things." },
    delivery: { label: "🛵 Order Grab Food", note: "Easy and comforting, hard on the wallet." },
    visa: { title: "🛂 Student pass renewal (EMGS)", story: "EMGS says your student pass expires soon. Renewal fee, medical check and insurance are due this week. No payment, no visa." },
    hospital: { title: "🏥 Fever: hospital visit", story: "You wake up burning hot. The clinic sends you to KMC for tests. Your insurance claim takes weeks; the bill is due today.", sick: "Too many late nights and skipped meals. Your roommate takes you to KMC. The doctor says: rest, eat properly." },
    terms: [],
    hint: "Penang, Malaysia: mamak stalls, hawker centres, nasi kandar, Rapid Penang buses, Grab, Gurney Drive, Komtar, Shopee sales, monsoon rain, EMGS student pass.",
  },
  {
    id: "uk-london", flag: "🇬🇧", country: "United Kingdom", city: "London", currency: "GBP", locale: "en-GB", rate: 1, demo: 400,
    cheapEat: { label: "🍟 Chippy with friends", note: "Chips and a chat fix most things." },
    delivery: { label: "🛵 Order Deliveroo", note: "Easy and comforting, hard on the wallet." },
    visa: { title: "🛂 Student visa extension", story: "Your UK student visa runs out before your course ends. The extension fee and the Immigration Health Surcharge are due now." },
    hospital: { title: "🏥 Twisted ankle: urgent care", story: "You twist your ankle running for the bus. The NHS is free, but the crutches, prescription and taxis home are not.", sick: "Too many late nights and meal deals. You faint in the library and spend the day at A&E. Rest, eat properly." },
    terms: terms("chippy", "Uber", "Amazon", "Oxford Street", "Camden Market", "fresh strawberries"),
    hint: "London, UK: Tesco meal deals, chippies, Greggs, Oyster card and the Tube, Deliveroo, Uber, Primark, rain, Home Office visa, NHS.",
  },
  {
    id: "us-nyc", flag: "🇺🇸", country: "United States", city: "New York", currency: "USD", locale: "en-US", rate: 1.5, demo: 600,
    cheapEat: { label: "🍕 Dollar-slice run with friends", note: "Pizza at midnight fixes most things." },
    delivery: { label: "🛵 Order DoorDash", note: "Easy and comforting, plus tip, plus fees." },
    visa: { title: "🛂 Visa & SEVIS paperwork", story: "Your F-1 status needs new paperwork: the SEVIS fee, a passport renewal and courier costs, all this week." },
    hospital: { title: "🏥 Urgent care visit", story: "A fever turns into a trip to urgent care. Your student insurance has a co-pay, and it is due today.", sick: "Too many all-nighters on coffee. You end up at urgent care. The doctor says: sleep and real food." },
    terms: terms("diner", "Uber", "Amazon", "Times Square", "street fair", "fresh peaches"),
    hint: "New York, USA: dollar pizza, bodegas, food trucks, MetroCard and the subway, DoorDash, Uber, Amazon, Target, F-1 visa, SEVIS, urgent care co-pays.",
  },
  {
    id: "de-berlin", flag: "🇩🇪", country: "Germany", city: "Berlin", currency: "EUR", locale: "de-DE", rate: 0.9, demo: 360,
    cheapEat: { label: "🥙 Döner with friends", note: "A late döner fixes most things." },
    delivery: { label: "🛵 Order Lieferando", note: "Easy and comforting, hard on the wallet." },
    visa: { title: "🛂 Residence permit (Ausländerbehörde)", story: "Your residence permit expires soon. The Ausländerbehörde wants the fee, new photos and proof of funds this week." },
    hospital: { title: "🏥 Doctor and pharmacy", story: "A bad flu. The doctor is covered, but the pharmacy, the extra insurance co-pay and taxis add up today.", sick: "Too many late nights and cold sandwiches. You collapse during a lecture. Rest, eat properly." },
    terms: terms("döner shop", "Uber", "Amazon", "Alexanderplatz", "flea market", "fresh cherries"),
    hint: "Berlin, Germany: döner, Späti, Mensa, BVG U-Bahn, Lieferando, Lidl and Aldi, Pfand bottles, Ausländerbehörde, Anmeldung.",
  },
  {
    id: "au-melbourne", flag: "🇦🇺", country: "Australia", city: "Melbourne", currency: "AUD", locale: "en-AU", rate: 1.75, demo: 700,
    cheapEat: { label: "🍜 Dumplings with friends", note: "Cheap dumplings fix most things." },
    delivery: { label: "🛵 Order Uber Eats", note: "Easy and comforting, hard on the wallet." },
    visa: { title: "🛂 Student visa & OSHC", story: "Your student visa needs extending and your OSHC health cover must be renewed with it. Both are due this week." },
    hospital: { title: "🏥 GP and scan", story: "Back pain sends you to a GP who orders a scan. OSHC pays part; the gap is due today.", sick: "Too many double shifts and skipped meals. You end up at the GP. Rest, eat properly." },
    terms: terms("dumpling bar", "Uber", "Amazon", "Flinders Street", "Queen Vic Market", "fresh mangoes"),
    hint: "Melbourne, Australia: dumplings on Swanston St, Myki and trams, Uber Eats, Coles and Woolies, Queen Vic Market, OSHC, 20-hour work limit.",
  },
  {
    id: "ca-toronto", flag: "🇨🇦", country: "Canada", city: "Toronto", currency: "CAD", locale: "en-CA", rate: 1.6, demo: 640,
    cheapEat: { label: "🍔 Food court with friends", note: "Poutine fixes most things." },
    delivery: { label: "🛵 Order Uber Eats", note: "Easy and comforting, hard on the wallet." },
    visa: { title: "🛂 Study permit extension", story: "Your study permit expires before your program ends. The IRCC fee and biometrics are due this week." },
    hospital: { title: "🏥 Walk-in clinic", story: "A fever. The clinic is covered, but the prescription and the winter taxi are not.", sick: "Too many late nights in the cold. You end up at a walk-in clinic. Rest, eat properly." },
    terms: terms("food court", "Uber", "Amazon", "Yonge-Dundas Square", "Kensington Market", "fresh blueberries"),
    hint: "Toronto, Canada: Tim Hortons, poutine, TTC Presto card, Uber Eats, No Frills, snow, IRCC study permit, walk-in clinics.",
  },
  {
    id: "jp-tokyo", flag: "🇯🇵", country: "Japan", city: "Tokyo", currency: "JPY", locale: "ja-JP", rate: 110, demo: 44000,
    cheapEat: { label: "🍜 Ramen with friends", note: "A late bowl of ramen fixes most things." },
    delivery: { label: "🛵 Order Uber Eats", note: "Easy and comforting, hard on the wallet." },
    visa: { title: "🛂 Residence card renewal", story: "Your student residence status needs renewing at the immigration bureau. The revenue stamp and documents are due this week." },
    hospital: { title: "🏥 Clinic visit", story: "A bad cold. National health insurance pays 70%; your 30% and the medicine are due today.", sick: "Too many late konbini dinners. You faint at your part-time job. Rest, eat properly." },
    terms: terms("ramen shop", "taxi", "Amazon", "Shibuya", "summer festival", "fresh peaches"),
    hint: "Tokyo, Japan: konbini, ramen, gyudon, Suica and trains, izakaya nights, Uber Eats, Don Quijote, immigration bureau, residence card.",
  },
  {
    id: "kr-seoul", flag: "🇰🇷", country: "South Korea", city: "Seoul", currency: "KRW", locale: "ko-KR", rate: 1000, demo: 400000,
    cheapEat: { label: "🍗 Chimaek with friends", note: "Chicken and beer fix most things." },
    delivery: { label: "🛵 Order Baemin", note: "Easy and comforting, hard on the wallet." },
    visa: { title: "🛂 D-2 visa extension", story: "Your D-2 student visa needs extending at the immigration office. Fees and documents are due this week." },
    hospital: { title: "🏥 Clinic visit", story: "A fever. Health insurance covers part; the rest and the pharmacy are due today.", sick: "Too many all-nighters in the PC bang. You collapse. Rest, eat properly." },
    terms: terms("chicken place", "taxi", "Coupang", "Myeongdong", "night market", "fresh strawberries"),
    hint: "Seoul, South Korea: kimbap, chimaek, convenience stores, T-money and the subway, Baemin, Coupang, PC bang, D-2 visa, ARC.",
  },
  {
    id: "tr-istanbul", flag: "🇹🇷", country: "Türkiye", city: "Istanbul", currency: "TRY", locale: "tr-TR", rate: 30, demo: 12000,
    cheapEat: { label: "🥙 Döner with friends", note: "A late döner fixes most things." },
    delivery: { label: "🛵 Order Yemeksepeti", note: "Easy and comforting, hard on the wallet." },
    visa: { title: "🛂 Residence permit (ikamet)", story: "Your student residence permit needs renewing. The card fee and health insurance are due this week." },
    hospital: { title: "🏥 Private clinic visit", story: "A bad fever. The state hospital queue is long; the private clinic is fast, and the bill is due today.", sick: "Too many late nights and simit dinners. You collapse. Rest, eat properly." },
    terms: terms("döner shop", "taxi", "Trendyol", "Taksim", "bazaar", "fresh figs"),
    hint: "Istanbul, Türkiye: simit, döner, çay, Istanbulkart and ferries, Yemeksepeti, Trendyol, bazaars, ikamet residence permit, rising prices.",
  },
  {
    id: "in-bangalore", flag: "🇮🇳", country: "India", city: "Bangalore", currency: "INR", locale: "en-IN", rate: 20, demo: 8000,
    cheapEat: { label: "🍛 Darshini with friends", note: "Dosa and filter coffee fix most things." },
    delivery: { label: "🛵 Order Swiggy", note: "Easy and comforting, hard on the wallet." },
    visa: { title: "🛂 FRRO residence permit", story: "Your student visa registration needs renewing with the FRRO. The fee and documents are due this week." },
    hospital: { title: "🏥 Clinic and tests", story: "Dengue fever symptoms. The tests and medicines at the private hospital are due today.", sick: "Too many late nights and skipped meals. You collapse. Rest, eat properly." },
    terms: terms("darshini", "auto-rickshaw", "Flipkart", "MG Road", "street market", "fresh mangoes"),
    hint: "Bangalore, India: dosa, darshinis, filter coffee, autos and Namma Metro, Swiggy, Zomato, Flipkart, monsoon, FRRO registration.",
  },
  {
    id: "ae-dubai", flag: "🇦🇪", country: "UAE", city: "Dubai", currency: "AED", locale: "en-AE", rate: 2.5, demo: 1000,
    cheapEat: { label: "🌯 Shawarma with friends", note: "A late shawarma fixes most things." },
    delivery: { label: "🛵 Order Talabat", note: "Easy and comforting, hard on the wallet." },
    visa: { title: "🛂 Student residence visa", story: "Your student residence visa and Emirates ID need renewing, with a medical test. Fees are due this week." },
    hospital: { title: "🏥 Clinic visit", story: "Heatstroke after a long walk. Insurance covers part; the co-pay is due today.", sick: "Too many late nights in the heat. You collapse. Rest, eat properly." },
    terms: terms("shawarma stand", "taxi", "Noon", "Dubai Mall", "night market", "fresh dates"),
    hint: "Dubai, UAE: shawarma, karak tea, Nol card and the Metro, Talabat, Noon, malls, summer heat, Emirates ID and residence visa.",
  },
];

export const DEFAULT_PLACE = PLACES[0];

export function placeById(id: unknown): Place {
  return PLACES.find((p) => p.id === id) ?? DEFAULT_PLACE;
}

/** Smallest sensible price step in this currency: 50 sen, 10 rupees, 100 yen… */
export function priceStep(p: Place): number {
  return p.rate < 5 ? 0.5 : 10 ** Math.floor(Math.log10(p.rate));
}

export function formatMoney(n: number, p: Place): string {
  const big = p.rate >= 5;
  return new Intl.NumberFormat(p.locale, {
    style: "currency",
    currency: p.currency,
    minimumFractionDigits: big || n % 1 === 0 ? 0 : 2,
    maximumFractionDigits: big ? 0 : 2,
  }).format(n);
}

/** Allowance limits in local currency. */
export const allowanceLimits = (p: Place) => ({ min: Math.round(100 * p.rate), max: Math.round(20_000 * p.rate) });

/** Swap Penang names in a built-in card for this place's equivalents. */
export function localize(text: string, p: Place): string {
  return p.terms.reduce(
    (t, [re, to]) => t.replace(re, (m, ...rest) => {
      const at = rest[rest.length - 2] as number;
      const before = (rest[rest.length - 1] as string).slice(0, at);
      const startsSentence = /^[^\p{L}\p{N}]*$/u.test(before) || /[.!?]\s+$/.test(before);
      return startsSentence ? to[0].toUpperCase() + to.slice(1) : to;
    }),
    text,
  );
}
