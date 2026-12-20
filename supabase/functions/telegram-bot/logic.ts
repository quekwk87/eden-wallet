// Pure logic for the Eden Wallet Telegram bot (no network, no database), so it can be tested.

export const TZ = "Asia/Singapore";

export type Person = "QWK" | "NXQ"; // QWK = Ducky, NXQ = Monkey
export type Ledger = "QWK" | "NXQ" | "NXQWK";
export type Scope = "joint" | "personal";
export type Payer = "me" | "joint_card";

export const LEDGERS: Ledger[] = ["QWK", "NXQ", "NXQWK"];
export const NAMES: Record<Ledger, string> = { QWK: "Ducky", NXQ: "Monkey", NXQWK: "Joint" };
export const isLedger = (s: unknown): s is Ledger => s === "QWK" || s === "NXQ" || s === "NXQWK";

// ── Ledger × Paid by ──────────────────────────────────────────────────────
// Every entry is "whose expense" (the ledger) and "who paid". These mirror the
// account types each ledger already uses in the app (types.ts / workspace settings):
//
//   ledger \ paid by   Ducky                     Monkey                    Joint
//   Ducky  (QWK)       OWN_EXPENSE               OWED_TO_NXQ  Ducky owes   OWED_TO_NXQWK Ducky owes Joint
//                                                             Monkey
//   Monkey (NXQ)       OWED_TO_QWK  Owed to      OWN_EXPENSE               OWED_TO_NXQWK Owed to Joint Fund
//                                   Ducky
//   Joint  (NXQWK)     OWED_BY_NXQWK Joint owes  OWED_TO_NXQ  Joint owes   OWN_EXPENSE   Joint Spending
//                                   Ducky                     Monkey
//
// The row is normally stored on the ledger whose expense it is. The one odd type is
// "Joint owes Ducky", which the joint ledger has always stored as OWED_BY_NXQWK.
//
// Exception for Monkey's chat (Weekiat, Dec 19): everything she logs stays on her own
// ledger, and what she paid with says whose expense it is. So joint spend that Monkey
// paid is stored on HER ledger as OWED_BY_NXQWK "Owed by Joint Fund" (the app counts
// "owed by X" rows as X's spend, utils.ts trueLedgerOf). Joint spend paid with the
// joint card still goes on the joint ledger, since her ledger has no type for it.
// From Ducky's chat, "Joint, paid by Monkey" stays as before (Joint owes Monkey).
const OWED_TO: Record<Ledger, string> = { QWK: "OWED_TO_QWK", NXQ: "OWED_TO_NXQ", NXQWK: "OWED_TO_NXQWK" };
const OWED_TO_WHO: Record<string, Ledger> = { OWED_TO_QWK: "QWK", OWED_TO_NXQ: "NXQ", OWED_TO_NXQWK: "NXQWK" };
const OWED_BY_WHO: Record<string, Ledger> = { OWED_BY_QWK: "QWK", OWED_BY_NXQ: "NXQ", OWED_BY_NXQWK: "NXQWK" };

// `sender` is who sent the message or tapped the button.
export function place(ledger: Ledger, paidBy: Ledger, sender?: Person): { ledger: Ledger; account_type: string } {
  if (ledger === paidBy) return { ledger, account_type: "OWN_EXPENSE" };
  if (sender === "NXQ" && ledger === "NXQWK" && paidBy === "NXQ") return { ledger: "NXQ", account_type: "OWED_BY_NXQWK" };
  if (ledger === "NXQWK" && paidBy === "QWK") return { ledger, account_type: "OWED_BY_NXQWK" };
  return { ledger, account_type: OWED_TO[paidBy] };
}

// Turn a stored row back into ledger / paid by, for the reply text and buttons.
// Also reads the other ways of recording the same thing (e.g. "Owed by Joint Fund"
// on Monkey's own ledger = Monkey paid for a joint expense).
export function readPlace(recorded: string, accountType: string): { ledger: Ledger; paidBy: Ledger } {
  const on: Ledger = isLedger(recorded) ? recorded : "NXQWK";
  if (accountType === "OWN_EXPENSE") return { ledger: on, paidBy: on };
  if (on === "NXQWK" && accountType === "OWED_BY_NXQWK") return { ledger: "NXQWK", paidBy: "QWK" };
  if (accountType in OWED_TO_WHO) return { ledger: on, paidBy: OWED_TO_WHO[accountType] };
  if (accountType in OWED_BY_WHO) return { ledger: OWED_BY_WHO[accountType], paidBy: on };
  return { ledger: on, paidBy: on }; // custom label: treat as that ledger's own spend
}

// Where a new message's entry goes, by who sent it and what the message said.
// "personal" = the sender's own ledger; "joint card" = the joint fund paid.
export function route(person: Person, scope: Scope, payer: Payer) {
  return place(scope === "personal" ? person : "NXQWK", payer === "joint_card" ? "NXQWK" : person, person);
}

export const sgDate = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d); // YYYY-MM-DD
export const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export const money = (n: number) => `$${n.toFixed(2)}`;
export const prettyDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-SG", { day: "numeric", month: "short", timeZone: "UTC" });

export type Categories = Record<string, string[]>;

export interface Parsed {
  amount: number;
  description: string;
  category: string;
  sub_category: string;
  date: string;
  scope: Scope | "unspecified";
  paid_by: Payer | "unspecified";
}

// Keyword rules: used when there's no API key or Claude is unavailable.
export const KEYWORDS: Array<[RegExp, string, string]> = [
  [/ntuc|fairprice|sheng ?siong|cold ?storage|giant|don ?don|supermarket|redmart/i, "Groceries", "Supermarket"],
  [/wet ?market|market/i, "Groceries", "Wet Market"],
  [/fruit/i, "Groceries", "fruits"],
  [/guardian|watsons|pharmacy|shampoo|toothpaste/i, "Groceries", "Health/Personal Care"],
  [/diaper|wet tissue|teat|milk powder|formula/i, "Baby Consumables", "avril"],
  [/toy/i, "Baby Consumables", "toys"],
  [/grab|gojek|taxi|cab|tada|zig/i, "Transport", "Taxi/Grab"],
  [/petrol|fuel|esso|shell|caltex|spc/i, "Transport", "Fuel"],
  [/parking|carpark/i, "Transport", "Parking"],
  [/mrt|bus|ez-?link|train/i, "Transport", "Public (Bus/Train)"],
  [/hawker|kopi|chicken rice|economic rice|cai fan|noodle|prata|coffee ?shop|food court/i, "Food", "Hawker"],
  [/cafe|coffee|starbucks|latte/i, "Food", "Cafe"],
  [/mcd|mcdonald|kfc|burger|subway|jollibee/i, "Food", "Fast Food"],
  [/bread|cake|dessert|bakery|ice cream|bubble tea|boba/i, "Food", "Dessert/Bread"],
  [/restaurant|dinner|lunch|brunch|steamboat|zi ?char/i, "Food", "Restaurant"],
  [/paediatric|pediatric|pd\b/i, "Health", "paediatrician"],
  [/doctor|clinic|gp\b|polyclinic|medicine/i, "Health", "doctor"],
  [/haircut|barber|salon/i, "Personal Maintanence", "Haircut"],
  [/swim|enrichment|class|lesson/i, "Baby School", "Enrichment"],
  [/school fee|preschool|infant ?care|childcare/i, "Baby School", "School Fees"],
  [/helper|maid/i, "Helper", "others"],
  [/hotel|flight|air ?ticket|airbnb/i, "Travel", "hotel"],
  [/shirt|dress|clothes|uniqlo|shoes/i, "Shopping", "Clothes"],
  [/gift|present/i, "Shopping", "Gifts"],
  [/insurance|premium/i, "Insurance", ""],
  [/netflix|spotify|subscription|icloud|disney/i, "Bills", "Subscriptions"],
  [/singtel|starhub|m1|circles|wifi|mobile plan/i, "Bills", "Mobile/Wifi"],
  [/sp ?group|utilities|electric|water bill/i, "Bills", "Utilities"],
  [/toto|4d/i, "Entertainment", "toto"],
];

export function parseWithRules(text: string, today: string): Parsed[] {
  const parts = text.split(/[,;\n]+/).map((p) => p.trim()).filter(Boolean);
  const out: Parsed[] = [];
  for (const part of parts) {
    const m = part.match(/(?:s?\$|sgd\s*)?(\d{1,6}(?:\.\d{1,2})?)/i);
    if (!m) continue;
    const amount = Number(m[1]);
    let description = part.replace(m[0], " ")
      .replace(/\b(spent|spend|paid|pay|at|on|for|from|yesterday|today|personal|joint card|joint account|mine|my)\b/gi, " ")
      .replace(/\s+/g, " ").trim();
    if (!description) description = "";
    const hit = KEYWORDS.find(([re]) => re.test(part));
    out.push({
      amount,
      description,
      category: hit?.[1] ?? "Others",
      sub_category: hit?.[2] ?? "Misc",
      date: /yesterday/i.test(part) ? addDays(today, -1) : today,
      scope: /\b(personal|mine|my own|for me)\b/i.test(part) || saysISpent(part) && !saysJointExpense(part) ? "personal"
        : saysJointExpense(part) ? "joint" : "unspecified",
      paid_by: /\bjoint (card|account)\b|\bfrom joint\b/i.test(part) ? "joint_card" : "unspecified",
    });
  }
  return out;
}

// "Joint card" / "joint account" says who PAID, not whose expense it is.
// Remove those words before looking for signs of a joint expense.
const PAYMENT_WORDS = /\b(using|with|on|from|via|by)?\s*(the\s+)?joint\s+(card|account|acct|a\/c)\b/gi;

// "Owed to joint" / "owe joint" / "owes the joint fund" means someone owes Joint, so it is
// NOT a joint expense either.
const OWE_WORDS = /\b(owed?|owes|owing)\s+(to\s+)?(the\s+)?joint(\s+fund)?\b/gi;

// The message says the spend is for the family / household (a joint expense).
export function saysJointExpense(text: string): boolean {
  const cleaned = text.replace(PAYMENT_WORDS, " ").replace(OWE_WORDS, " ");
  return /\b(joint|family|household|kids?|eden|avril)\b/i.test(cleaned);
}

// "I spent ..." / "I paid ..." / "I bought ...": the sender's own expense (Weekiat, Dec 20),
// unless it says it was for someone else.
export function saysISpent(text: string): boolean {
  return /\bi\s+(spent|spend|paid|bought)\b/i.test(text)
    && !/\bfor\s+(monkey|ducky|my wife|wife|my husband|husband|her|him)\b/i.test(text);
}

export function cleanEntry(p: Parsed, cats: Categories, today: string): Parsed | null {
  const amount = Math.round(Number(p.amount) * 100) / 100;
  if (!isFinite(amount) || amount <= 0 || amount > 50000) return null;
  let { category, sub_category } = p;
  if (!(category in cats)) {
    category = "Others";
    sub_category = "Misc";
  } else if (sub_category && !cats[category].includes(sub_category)) {
    sub_category = "";
  }
  let date = /^\d{4}-\d{2}-\d{2}$/.test(p.date) ? p.date : today;
  if (date > addDays(today, 1) || date < addDays(today, -90)) date = today;
  return { ...p, amount, category, sub_category: sub_category ?? "", date, description: (p.description ?? "").slice(0, 120) };
}

// ── Reply text and buttons ────────────────────────────────────────────────

export interface LedgerSettings {
  map: Categories;
  order: string[];
  labels: Record<string, string>; // account_type -> the label that ledger shows in the app
}

// e.g.  Logged $12.00 · Food › Hawker · kopi
//       Ledger: Joint · Paid by: Monkey · 18 Dec
//       Joint owes Monkey
export function entryText(row: any, s: LedgerSettings | null, suffix: string) {
  const { ledger, paidBy } = readPlace(row.ledger, row.account_type);
  const cat = row.sub_category ? `${row.spending_category} › ${row.sub_category}` : row.spending_category;
  const note = row.remarks ? ` · ${row.remarks}` : "";
  const lines = [
    `Logged ${money(Number(row.amount))} · ${cat}${note}`,
    `Ledger: ${NAMES[ledger]} · Paid by: ${NAMES[paidBy]} · ${prettyDate(row.date)}${suffix}`,
  ];
  // Who owes whom, in the words the app uses for that ledger.
  if (ledger !== paidBy) lines.push(s?.labels[row.account_type] ?? `${NAMES[ledger]} owes ${NAMES[paidBy]}`);
  // The category lists differ by ledger (e.g. only Monkey's and Joint have "Avril").
  // `s` is the settings of the ledger the row is stored on, which can differ from `ledger`.
  if (s && Object.keys(s.map).length > 0 && !(row.spending_category in s.map)) {
    lines.push(`${NAMES[isLedger(row.ledger) ? row.ledger : ledger]}'s ledger has no "${row.spending_category}" category. Tap Change category to pick one.`);
  }
  return lines.join("\n");
}

export function entryButtons(logId: number, row: any) {
  const { ledger, paidBy } = readPlace(row.ledger, row.account_type);
  return {
    inline_keyboard: [
      [{ text: "Change category", callback_data: `c:${logId}` }, { text: "Undo", callback_data: `u:${logId}` }],
      [
        { text: `Ledger: ${NAMES[ledger]}`, callback_data: `l:${logId}` },
        { text: `Paid by: ${NAMES[paidBy]}`, callback_data: `p:${logId}` },
      ],
    ],
  };
}

// Ducky / Monkey / Joint, with a tick on the current one.
export function pickerButtons(logId: number, set: "L" | "P", current: Ledger) {
  return {
    inline_keyboard: [
      LEDGERS.map((l) => ({ text: `${l === current ? "✓ " : ""}${NAMES[l]}`, callback_data: `${set}:${logId}:${l}` })),
      [{ text: "Cancel", callback_data: `x:${logId}` }],
    ],
  };
}
