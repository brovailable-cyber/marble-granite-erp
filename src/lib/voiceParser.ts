// Enterprise AI Voice Assistant Engine
// Understands natural Urdu, Roman Urdu, English, and Punjabi speech.
// Entity-first parsing: extracts names and amounts from natural word order
// of each language rather than forcing English sentence patterns.

export type IntentType =
  | 'customer_payment'
  | 'customer_order'
  | 'purchase'
  | 'purchase_payment'
  | 'expense'
  | 'salary_payment'
  | 'contract_labour'
  | 'query_cash'
  | 'query_customer_balance'
  | 'query_supplier_balance'
  | 'query_today_sales'
  | 'query_month_profit'
  | 'query_today_expenses'
  | 'query_pending_payments'
  | 'query_help'
  | 'unknown';

export interface ParsedIntent {
  type: IntentType;
  customer?: string;
  supplier?: string;
  worker?: string;
  amount?: number;
  category?: string;
  city?: string;
  material?: string;
  workType?: string;
  quantity?: number;
  unit?: string;
  rate?: number;
  paid?: number;
  isAdvance?: boolean;
  date?: string;
  notes?: string;
  reason?: string;
}

export interface ParseResult {
  intents: ParsedIntent[];
  needsFollowUp?: string;
}

// ============================================================
// NUMBER PARSING — Pakistani number words across all 4 languages
// ============================================================

const NUMBER_WORDS: Record<string, number> = {
  ek: 1, aik: 1, ikk: 1, ik: 1, do: 2, teen: 3, tin: 3, char: 4, chaar: 4, paanch: 5, panch: 5, panj: 5, chhe: 6, chh: 6, saat: 7, sat: 7, aath: 8, ath: 8, nau: 9, das: 10,
  gyara: 11, baara: 12, tera: 13, chauda: 14, pandra: 15, sola: 16, satra: 17, athara: 18, unnis: 19, bis: 20,
  hazaar: 1000, hazar: 1000, hazzaar: 1000, lakh: 100000, lac: 100000, lakhk: 100000, crore: 10000000, karor: 10000000, karod: 10000000,
  hundred: 100, thousand: 1000, million: 1000000,
};

export function parseNumberWords(text: string): number | null {
  const tokens = text.toLowerCase().split(/[\s,]+/).filter(Boolean);
  let total = 0;
  let current = 0;
  let found = false;
  for (const t of tokens) {
    if (/^\d+$/.test(t)) {
      current += parseInt(t, 10);
      found = true;
    } else if (NUMBER_WORDS[t] !== undefined) {
      const mult = NUMBER_WORDS[t];
      if (mult >= 1000) {
        if (current === 0) current = 1;
        total += current * mult;
        current = 0;
      } else {
        current += mult;
      }
      found = true;
    } else if (/^\d+(?:\.\d+)?$/.test(t)) {
      current += parseFloat(t);
      found = true;
    } else {
      total += current;
      current = 0;
    }
  }
  total += current;
  return found ? total : null;
}

function extractAmount(text: string): number | null {
  // "50,000", "180000", "20 hazaar", "2 lakh", "50000", "50k", "panch hazaar"
  const numericMatch = text.match(/(\d[\d,]*)\s*(hazaar|hazar|hazzaar|lakh|lac|lakhk|thousand|crore|karor|karod|k|k)?\b/i);
  if (numericMatch) {
    const raw = numericMatch[1].replace(/,/g, '');
    let n = parseFloat(raw);
    const suffix = numericMatch[0].toLowerCase();
    if (suffix.includes('hazaar') || suffix.includes('hazar') || suffix.includes('hazzaar') || suffix.includes('thousand') || (suffix.endsWith('k') && !suffix.includes('karor'))) {
      n *= 1000;
    } else if (suffix.includes('lakh') || suffix.includes('lac') || suffix.includes('lakhk')) {
      n *= 100000;
    } else if (suffix.includes('crore') || suffix.includes('karor') || suffix.includes('karod')) {
      n *= 10000000;
    }
    if (!isNaN(n) && n > 0) return n;
  }
  return parseNumberWords(text);
}

// ============================================================
// NAME EXTRACTION — language-agnostic
// ============================================================

function capitalize(s: string): string {
  return s.split(' ').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ').trim();
}

// Urdu/Punjabi grammatical particles that are NOT part of a name
const PARTICLES = new Set([
  'ne', 'ka', 'ki', 'ke', 'ko', 'se', 'ka', 'ki', 'ke', 'ko', 'se',
  'da', 'di', 'de', 'nu', 'nu', 'to', 'ton', 'ne', 'kaun', 'kis',
  'hai', 'tha', 'the', 'thi', 'hain', 'ho', 'hoga', 'hogi',
  'main', 'mein', 'me', 'hum', 'ham', 'wo', 'woh', 'woh', 'ye', 'yeh',
  'aur', 'or', 'and', 'par', 'lekin', 'magar', 'is', 'us', 'ka', 'ki',
  'ke', 'ka', 'ki', 'ke', 'ko', 'se', 'ne', 'ka', 'ki', 'ke', 'ko', 'se',
  'diya', 'deya', 'diye', 'deye', 'de', 'dena', 'deni', 'deta', 'deti', 'dete', 'deti',
  'kharida', 'khareeda', 'kharid', 'khareed', 'khareedi', 'khareedi',
  'becha', 'becha', 'bechi', 'bech', 'bechna', 'bechni', 'bechte', 'bechti',
  'paisa', 'paise', 'payment', 'paid', 'pay', 'advance', 'qist', 'installment',
  'salary', 'tankhwa', 'tankhuwa', 'tankhuva', 'mazdoori', 'ujrat', 'ujraat',
  'kharch', 'kharcha', 'kharcha', 'lagaya', 'lagayi', 'lagaye', 'hua', 'hue', 'hue',
  'received', 'from', 'to', 'of', 'for', 'has', 'have', 'the', 'a', 'an',
  'worth', 'value', 'cost', 'amount', 'total', 'kitna', 'kitni', 'kya', 'kya',
  'show', 'dikhao', 'batao', 'bata', 'dikhao', 'dikhao', 'dikhana', 'batao',
  'balance', 'baki', 'baaki', 'baqaya', 'bakaaya', 'remaining', 'udhaar', 'due',
  'cash', 'bank', 'account', 'hisaab', 'hisab', 'ledger', 'book',
  'aaj', 'today', 'kal', 'yesterday', 'parso', 'tomorrow',
  'is', 'month', 'mahine', 'mahina', 'mahine', 'saal', 'year', 'week', 'hafta', 'hafta',
  'ka', 'ki', 'ke', 'ka', 'ki', 'ke', 'ne', 'se', 'ko', 'ne', 'ko', 'se',
  'i', 'me', 'mera', 'meri', 'mere', 'mera', 'meri', 'mere', 'humara', 'humari', 'humare',
  'uska', 'uski', 'uske', 'uska', 'uski', 'uske', 'iska', 'iski', 'iske', 'iska', 'iski', 'iske',
  'the', 'this', 'that', 'these', 'those', 'it', 'its', 'they', 'them', 'their',
  'was', 'were', 'been', 'being', 'am', 'are', 'is', 'be', 'been',
  'will', 'would', 'shall', 'should', 'can', 'could', 'may', 'might', 'must',
  'do', 'does', 'did', 'done', 'doing', 'have', 'has', 'had', 'having',
  'about', 'above', 'after', 'again', 'against', 'all', 'am', 'an', 'and', 'any', 'are',
  'as', 'at', 'be', 'because', 'been', 'before', 'being', 'below', 'between', 'both',
  'but', 'by', 'can', 'did', 'do', 'does', 'doing', 'don', 'down', 'during', 'each',
  'few', 'for', 'from', 'further', 'had', 'has', 'have', 'having', 'he', 'her', 'here',
  'hers', 'him', 'his', 'how', 'i', 'if', 'in', 'into', 'is', 'it', 'its', 'just', 'me',
  'more', 'most', 'my', 'no', 'nor', 'not', 'now', 'of', 'off', 'on', 'once', 'only',
  'or', 'other', 'our', 'out', 'over', 'own', 's', 'same', 'she', 'should', 'so',
  'some', 'such', 't', 'than', 'that', 'the', 'their', 'theirs', 'them', 'then', 'there',
  'these', 'they', 'this', 'those', 'through', 'to', 'too', 'under', 'until', 'up',
  'very', 'was', 'we', 'were', 'what', 'when', 'where', 'which', 'while', 'who',
  'whom', 'why', 'will', 'with', 'would', 'you', 'your', 'yours',
]);

// Extract a person's name from a sentence, regardless of word order.
// Strategy: find capitalized words (or first noun-like tokens) that aren't particles/verbs.
function extractName(text: string): string | undefined {
  // Remove the amount tokens so they don't get mistaken for names
  const withoutNumbers = text.replace(/\d[\d,]*\s*(hazaar|hazar|hazzaar|lakh|lac|lakhk|thousand|crore|karor|karod|k|k)?\b/gi, '');
  // Remove common verbs and action words
  const cleaned = withoutNumbers
    .replace(/\b(diya|deya|diye|deye|de|dena|deni|deta|deti|dete|deti|dijiye|deya|de diya|de diye|deya hai|deya hain|deya tha|deya the|deya thi|deya thi)\b/gi, '')
    .replace(/\b(kharida|khareeda|kharid|khareed|khareedi|khareedi|khareeda|kharida)\b/gi, '')
    .replace(/\b(becha|bechi|bech|bechna|bechni|bechte|bechti|bech diya|bech diye)\b/gi, '')
    .replace(/\b(received|paid|pay|payment|advance|qist|installment|salary|tankhwa|tankhuwa|tankhuva|mazdoori|ujrat|ujraat)\b/gi, '')
    .replace(/\b(kharch|kharcha|lagaya|lagayi|lagaye|spent|spend|hua|hue|hua|hue)\b/gi, '')
    .replace(/\b(paisa|paise|cash|bank|account|hisaab|hisab|ledger|book|balance|baki|baaki|baqaya|bakaaya|remaining|udhaar|due)\b/gi, '')
    .replace(/\b(show|dikhao|batao|bata|dikhana|batao|kitna|kitni|kya|hai|tha|the|thi|hain|ho|hoga|hogi)\b/gi, '')
    .replace(/\b(from|to|of|for|has|have|the|a|an|worth|value|cost|amount|total|ka|ki|ke|ne|se|ko|nu|da|di|de|ton|to)\b/gi, '')
    .replace(/\b(aaj|today|kal|yesterday|parso|tomorrow|is|month|mahine|mahina|saal|year|week|hafta)\b/gi, '')
    .replace(/\b(i|me|mera|meri|mere|humara|humari|humare|uska|uski|uske|iska|iski|iske|main|mein|hum|ham|wo|woh|ye|yeh)\b/gi, '')
    .replace(/\b(aur|or|and|par|lekin|magar|phir|then|also|fir|uske|baad|bad)\b/gi, '')
    .replace(/\b(side|gola|lattar|cutting|grinding|fitting|polish|tile|marble|granite|work|slab|stone|quartz|travertine|onyx|jet|black|emerald|impala|sunny|teak|kitchen|counter|sandstone|limestone|material|sauda|maal)\b/gi, '')
    .replace(/\b(rate|quantity|sqft|sq|ft|fit|feet|foot|meter|piece|pc|nos|number|square)\b/gi, '')
    .replace(/\b(supplier|kharid|purchase|maaldaar|customer|labour|labourer|worker|employee|mazdoor|karigar|mistri|mistri)\b/gi, '')
    .replace(/\b(lahore|karachi|faisalabad|islamabad|rawalpindi|multan)\b/gi, '')
    .replace(/\b(tea|chai|cha|pani|water|paani|refreshment|refreshments|nasta|nashta|fuel|petrol|diesel|office|rent|kiraaya|kiraya|kiraye|electricity|bijli|bill|home|ghar|misc|miscellaneous|transport|sawari|marketing|advertising|phone|mobile|internet|repair|maintenance|lunch|dinner|food)\b/gi, '')
    .replace(/[.,;:|!?"'()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return undefined;

  // Now the remaining tokens should mostly be the name. Filter out residual particles.
  const tokens = cleaned.split(' ').filter((w) => {
    const wl = w.toLowerCase();
    if (PARTICLES.has(wl)) return false;
    if (w.length < 2) return false;
    return true;
  });

  if (tokens.length === 0) return undefined;

  // Take up to 3 consecutive name tokens
  const name = tokens.slice(0, 3).join(' ');
  return capitalize(name) || undefined;
}

const CITIES = ['lahore', 'karachi', 'faisalabad', 'islamabad', 'rawalpindi', 'multan'];
const WORK_TYPES = ['side polish', 'gola', 'lattar', 'cutting', 'grinding', 'fitting', 'polish', 'tile', 'marble work', 'granite work'];
const MATERIALS = ['granite', 'marble', 'slab', 'tile', 'stone', 'quartz', 'travertine', 'onyx', 'jet black', 'emerald', 'impala', 'sunny', 'teak', 'kitchen top', 'counter', 'sandstone', 'limestone'];

const EXPENSE_KEYWORDS: Record<string, string> = {
  tea: 'tea', chai: 'tea', cha: 'tea',
  pani: 'water', water: 'water', paani: 'water',
  refreshment: 'customer refreshments', refreshments: 'customer refreshments', nasta: 'customer refreshments', nashta: 'customer refreshments',
  fuel: 'fuel', petrol: 'fuel', diesel: 'fuel',
  office: 'office expense',
  rent: 'shop rent', kiraaya: 'shop rent', kiraya: 'shop rent', kiraye: 'shop rent',
  electricity: 'electricity bill', bijli: 'electricity bill', bill: 'electricity bill',
  home: 'home expense', ghar: 'home expense',
  misc: 'miscellaneous', miscellaneous: 'miscellaneous',
  transport: 'transport', sawari: 'transport',
  marketing: 'marketing', advertising: 'marketing',
  phone: 'phone bill', mobile: 'phone bill',
  internet: 'internet',
  repair: 'repair', maintenance: 'repair',
  lunch: 'lunch', dinner: 'dinner', food: 'food',
};

// ============================================================
// QUERY DETECTION — natural phrasings in all 4 languages
// ============================================================

const QUERY_PATTERNS: { type: IntentType; patterns: RegExp[] }[] = [
  {
    type: 'query_cash',
    patterns: [
      /how much cash/i, /cash (balance|do we have|in hand|available|hai|kitna|kitni)/i,
      /kitna cash/i, /cash kitna hai/i, /paisa kitna hai/i, /paisa kithe hai/i,
      /balance kya hai/i, /current balance/i, /cash balance dikhao/i, /cash kithe/i,
      /kitne paise hain/i, /paise kitne hain/i, /kitna paisa hai/i,
      /cash kitta hai/i, /cash kita hai/i, /cash kitna/i, /cash kinni/i,
      /paase kitne ne/i, /paase kitta ne/i,
    ],
  },
  {
    type: 'query_today_sales',
    patterns: [
      /today'?s sales/i, /today sales/i, /aaj ki sale/i, /aaj ki selling/i,
      /aaj kitna sale hua/i, /aaj bech kitna/i, /today bech/i,
      /aaj ka hisab/i, /today ka business/i,
      /aaj kitni sale hui/i, /aaj bechi kitni/i, /aaj ki kamai/i,
      /aaj bech ke kitne hue/i, /aaj ka kaam/i, /aaj kitna kaam hua/i,
    ],
  },
  {
    type: 'query_month_profit',
    patterns: [
      /month profit/i, /monthly profit/i, /is month profit/i, /this month profit/i,
      /is mahine ka profit/i, /is mahine ka munafa/i, /mahine ka munafa/i,
      /profit kya hai/i, /net profit/i, /munafa kitna/i, /munafa kya/i,
      /is mahine ka munafa kitna hai/i, /is mahine ka fayda/i, /is mahine ka fayda kitna/i,
      /is mahine ka nafa/i, /mahine ka nafa/i, /is mahine ka nafa kitna/i,
      /is mahine daa munafa/i, /is mahine daa nafa/i,
    ],
  },
  {
    type: 'query_today_expenses',
    patterns: [
      /today'?s expense/i, /today expense/i, /aaj ka kharch/i, /aaj kitna kharch/i,
      /aaj ka kharcha/i, /today kharch/i, /aaj kharch kitna/i,
      /aaj kitna kharcha hua/i, /aaj ka kharcha kitna hai/i, /aaj kharcha kitna/i,
      /aaj daa kharcha/i, /aaj kinni kharcha hui/i,
    ],
  },
  {
    type: 'query_pending_payments',
    patterns: [
      /pending payment/i, /outstanding/i, /kitna bakaaya/i, /kitna baqaya/i,
      /kis kis ka paisa baki/i, /baki kitna/i, /due kitna/i, /dues/i,
      /maujooda udhaar/i, /udhaar kitna/i, /recover karna/i, /recovery/i,
      /kis kis ka paise baki hain/i, /kitna udhaar hai/i, /kitne udhaar hain/i,
      /kis kis nu paise bakki ne/i, /kitna bakkaaya hai/i, /kitna baqaya hai/i,
      /kis kis ka paisa baaki/i, /kis kis ka paisa bakaaya/i,
    ],
  },
  {
    type: 'query_help',
    patterns: [
      /help/i, /kya kar sakte/i, /what can you do/i, /commands/i, /example/i,
      /kaise use kare/i, /guide/i, /kya kar sakte ho/i, /kya kar sakta hai/i,
      /ki kya kar sakde/i, /kya kya kar sakte/i,
    ],
  },
];

function isQuery(text: string): ParsedIntent | null {
  const lower = text.toLowerCase();
  for (const { type, patterns } of QUERY_PATTERNS) {
    for (const p of patterns) {
      if (p.test(lower)) return { type };
    }
  }
  return null;
}

// ---- Customer / supplier balance query ----

function isCustomerBalanceQuery(text: string): ParsedIntent | null {
  const lower = text.toLowerCase();
  // "Show Arsalan's balance" / "Arsalan ka balance" / "Arsalan ka kitna baki" / "Arsalan ka kitna baqaya hai"
  if (/(balance|baki|baaki|baqaya|bakaaya|remaining|udhaar|due)/i.test(lower) && !/(supplier|kharid|purchase)/i.test(lower)) {
    const name = extractName(text);
    if (name) {
      return { type: 'query_customer_balance', customer: name };
    }
  }
  return null;
}

function isSupplierBalanceQuery(text: string): ParsedIntent | null {
  const lower = text.toLowerCase();
  if (/(supplier balance|supplier ka|kharid|purchase balance|supplier baki|supplier baaki|supplier ka baqaya|supplier ka bakaaya)/i.test(lower)) {
    const name = extractName(text);
    if (name) {
      return { type: 'query_supplier_balance', supplier: name };
    }
  }
  return null;
}

// ============================================================
// INTENT DETECTION — language-agnostic keyword matching
// ============================================================

// Payment verbs across all 4 languages
const PAY_VERBS = /\b(diya|deya|diye|deye|de diya|de diye|dijiye|deya hai|deya hain|deya tha|deya the|deya thi|de|dena|deni|deta|deti|dete|deti|paid|pay|payment|received|wasool|wasuli|advance|qist|installment|has paid|ne diya|ne diye|ne diya hai|ne diye hain|ne deya|ne deye|se diya|se diye|se mila|se wasool)\b/i;

// Purchase verbs
const PURCHASE_VERBS = /\b(purchas|kharid|kharida|khareeda|khareedi|kharid liya|kharid li|khareed liya|khareed li|buy|bought|maal|material|sauda|khareed kar|kharid kar)\b/i;

// Expense verbs
const EXPENSE_VERBS = /\b(spent|spend|kharch|kharcha|kharcha kiya|kharch hue|kharch hua|lagaya|lagayi|lagaye|kharcha hua|kharcha hue|kharch kiya|kharcha howa|kharch howa)\b/i;

// Salary verbs
const SALARY_VERBS = /\b(salary|tankhwa|tankhuwa|tankhuva|mazdoori|ujrat|ujraat|weekly|hafta|haftaari|receive|should receive|should get|tankhwa diya|tankhuwa diya|salary diya|salary di|salary deni|tankhwa deni|tankhuwa deni)\b/i;

// Supplier indicators
const SUPPLIER_HINTS = /\b(supplier|kharid|purchase|maaldaar|maal daar|supplier ko|supplier ne|supplier se|kharid farosh|supplier ka|supplier ki)\b/i;

// Labour/worker indicators
const LABOUR_HINTS = /\b(labour|labourer|worker|employee|mazdoor|karigar|mistri|mistri|mazdoor ko|mazdoor ne|karigar ko|karigar ne|worker ko|worker ne|labour ko|labour ne|employee ko|employee ne)\b/i;

// ============================================================
// SINGLE ACTION PARSER — natural word order
// ============================================================

function parseSingleAction(text: string, context?: ConversationContext): ParsedIntent {
  const t = text.trim();
  if (!t) return { type: 'unknown', reason: 'Empty input' };
  const lower = t.toLowerCase();

  // Check queries first
  const query = isQuery(t);
  if (query) return query;

  const custBalQuery = isCustomerBalanceQuery(t);
  if (custBalQuery) return custBalQuery;

  const suppBalQuery = isSupplierBalanceQuery(t);
  if (suppBalQuery) return suppBalQuery;

  const amount = extractAmount(t);
  const name = extractName(t);

  // ---- Purchase payment to supplier ----
  // "Ahmad Marble ko 50000 diya" / "supplier Ahmad ko 50000 diya" / "pay 50000 to supplier"
  if (SUPPLIER_HINTS.test(lower) && PAY_VERBS.test(lower)) {
    if (amount === null) return { type: 'unknown', reason: 'Could not detect the payment amount. How much did you pay?' };
    let supplier = name ?? context?.lastSupplier;
    if (supplier) supplier = capitalize(supplier);
    return { type: 'purchase_payment', supplier, amount, notes: t };
  }

  // ---- Purchase (buying material) ----
  // "Purchased marble worth 500000 from Ahmad Marble" / "Lahore se granite kharida 2 lakh" / "Ahmad se marble kharidi 5 lakh"
  if (PURCHASE_VERBS.test(lower)) {
    if (amount === null) return { type: 'unknown', reason: 'Could not detect the purchase amount. What was the total cost?' };
    let city: string | undefined;
    for (const c of CITIES) {
      if (lower.includes(c)) { city = c.charAt(0).toUpperCase() + c.slice(1); break; }
    }
    let supplier = name ?? context?.lastSupplier;
    if (supplier) supplier = capitalize(supplier);
    let material: string | undefined;
    for (const mat of MATERIALS) {
      if (lower.includes(mat)) { material = mat; break; }
    }
    return { type: 'purchase', supplier, city, material, amount, notes: t };
  }

  // ---- Expense ----
  // "I spent 800 on tea" / "chai pe 200 kharch" / "bijli ka bill 15000" / "800 kharch hue chai par"
  let expenseCategory: string | undefined;
  for (const [kw, cat] of Object.entries(EXPENSE_KEYWORDS)) {
    if (lower.includes(kw)) { expenseCategory = cat; break; }
  }
  if (expenseCategory && (amount !== null || EXPENSE_VERBS.test(lower))) {
    if (amount === null) return { type: 'unknown', reason: 'Could not detect the expense amount. How much did you spend?' };
    return { type: 'expense', category: expenseCategory, amount, notes: t };
  }
  if (EXPENSE_VERBS.test(lower)) {
    if (amount === null) return { type: 'unknown', reason: 'Could not detect the expense amount. How much did you spend?' };
    let category = 'miscellaneous';
    for (const [kw, cat] of Object.entries(EXPENSE_KEYWORDS)) {
      if (lower.includes(kw)) { category = cat; break; }
    }
    return { type: 'expense', category, amount, notes: t };
  }

  // ---- Salary / labour payment ----
  // "Aamir should receive 1000" / "Raza ko 5000 salary diya" / "salary 8000 to Ahmed" / "Raza ne tankhwa liya 5000"
  if (SALARY_VERBS.test(lower) || (LABOUR_HINTS.test(lower) && PAY_VERBS.test(lower))) {
    if (amount === null) return { type: 'unknown', reason: 'Could not detect the salary amount. How much did you pay?' };
    let worker = name ?? context?.lastWorker;
    if (worker) worker = capitalize(worker);
    const isAdvance = /advance/i.test(lower);
    return { type: 'salary_payment', worker, amount, isAdvance, notes: t };
  }

  // ---- Contract labour ----
  // "side polish 100 sqft, rate 50, Raza" / "gola 50 fit, Ahmed ko 5000 diya"
  for (const wt of WORK_TYPES) {
    if (lower.includes(wt)) {
      let worker = name ?? context?.lastWorker;
      if (worker) worker = capitalize(worker);
      const qtyMatch = t.match(/(\d+(?:\.\d+)?)\s*(sqft|sq ft|square|fit|feet|foot|meter|piece|pc|nos|number)/i);
      const quantity = qtyMatch ? parseFloat(qtyMatch[1]) : undefined;
      const unit = qtyMatch ? qtyMatch[0].replace(qtyMatch[1], '').trim().toLowerCase() : undefined;
      const rateMatch = t.match(/rate\s*(\d+(?:\.\d+)?)/i);
      const rate = rateMatch ? parseFloat(rateMatch[1]) : undefined;
      const paid = amount ?? undefined;
      return { type: 'contract_labour', worker, workType: wt, quantity, unit, rate, paid, notes: t };
    }
  }

  // ---- Customer payment (default for any "diya/diye/paid" with a name) ----
  // "Arsalan ne 50,000 diye" / "Arsalan has paid 50000" / "Ali ne 20 hazaar advance diya" / "received 10000 from Ali"
  if (PAY_VERBS.test(lower)) {
    if (amount === null) return { type: 'unknown', reason: 'Could not detect the amount. How much was received?' };
    let customer = name ?? context?.lastCustomer;
    if (customer) customer = capitalize(customer);
    return { type: 'customer_payment', customer, amount, notes: t };
  }

  // ---- Graceful fallback: extract whatever we can, ask only for what's missing ----
  // If we found a name and an amount but no recognized verb, ask what the transaction is.
  if (name && amount !== null) {
    return {
      type: 'unknown',
      reason: `I heard the name "${name}" and the amount PKR ${amount.toLocaleString()}, but I'm not sure what transaction this is. Is this a payment from a customer, a purchase, an expense, or a salary payment?`,
      customer: name,
      amount,
      notes: t,
    } as ParsedIntent;
  }
  // If we found an amount but no name, ask who it involves.
  if (amount !== null && !name) {
    return {
      type: 'unknown',
      reason: `I heard the amount PKR ${amount.toLocaleString()}, but I didn't catch who this involves. Can you tell me the customer, supplier, or worker's name?`,
      amount,
      notes: t,
    } as ParsedIntent;
  }
  // If we found a name but no amount, ask how much.
  if (name && amount === null) {
    return {
      type: 'unknown',
      reason: `I heard the name "${name}", but I didn't catch the amount. How much was this transaction for?`,
      customer: name,
      notes: t,
    } as ParsedIntent;
  }

  return { type: 'unknown', reason: 'I could not understand that. Try: "Arsalan ne 50000 diye" or "Ahmad se marble kharidi 5 lakh" or "800 kharch hue chai par" or "How much cash do we have?"' };
}

// ============================================================
// CONVERSATION CONTEXT (memory)
// ============================================================

export interface ConversationContext {
  lastCustomer?: string;
  lastSupplier?: string;
  lastWorker?: string;
  lastAmount?: number;
  lastIntentType?: IntentType;
}

export function updateContext(context: ConversationContext, intent: ParsedIntent): ConversationContext {
  return {
    ...context,
    lastCustomer: intent.customer ?? context.lastCustomer,
    lastSupplier: intent.supplier ?? context.lastSupplier,
    lastWorker: intent.worker ?? context.lastWorker,
    lastAmount: intent.amount ?? context.lastAmount,
    lastIntentType: intent.type,
  };
}

// ============================================================
// MULTI-ACTION SPLITTER
// Splits compound sentences: "Arsalan paid 50000, I bought marble from Ahmad for 450000, and I spent 800 on tea"
// ============================================================

function splitActions(text: string): string[] {
  // Split on connectors: "and", "aur", "also", "phir", "then", "uske baad", "fir"
  let parts = text.split(/\s+(?:and|aur|also|phir|then|uske baad|fir|uske+bad|phir)\s+/i);
  // Split on semicolons and pipes
  const further: string[] = [];
  for (const p of parts) {
    further.push(...p.split(/\s*[;|]\s*/));
  }
  // Split on commas that are followed by a pronoun + verb (new clause)
  // e.g. "Arsalan paid 50000, I bought marble..." → split after the comma
  parts = [];
  for (const seg of further) {
    // Split on ", I " / ", main " / ", hum " patterns (new subject starts)
    const subSegs = seg.split(/,\s*(?=(?:i|main|mein|hum|ham|wo|woh|ye|yeh|uska|iska)\s+(?:spent|bought|purchas|kharid|khareed|diya|deya|paid|pay|kharch|salary|tankhwa))/i);
    parts.push(...subSegs);
  }
  return parts.map((s) => s.trim()).filter(Boolean);
}

// ============================================================
// MAIN PARSE FUNCTION
// ============================================================

export function parseVoice(text: string, context?: ConversationContext): ParseResult {
  const t = text.trim();
  if (!t) return { intents: [{ type: 'unknown', reason: 'Empty input' }] };

  // Check if it's a query first — queries are single-intent
  const query = isQuery(t) ?? isCustomerBalanceQuery(t) ?? isSupplierBalanceQuery(t);
  if (query) return { intents: [query] };

  // Split into multiple actions
  const segments = splitActions(t);
  const intents: ParsedIntent[] = [];

  for (const seg of segments) {
    const intent = parseSingleAction(seg, context);
    intents.push(intent);
    // Update context as we go so later segments can reference earlier entities
    if (intent.type !== 'unknown') {
      context = updateContext(context ?? {}, intent);
    }
  }

  // Check for missing critical info → follow-up question (never guess)
  for (const intent of intents) {
    if (intent.type === 'customer_payment' && !intent.customer) {
      return { intents, needsFollowUp: 'Which customer is this payment from? Kis customer ne diya?' };
    }
    if (intent.type === 'salary_payment' && !intent.worker) {
      return { intents, needsFollowUp: 'Which worker is this salary payment for? Kis mazdoor ko diya?' };
    }
    if (intent.type === 'purchase_payment' && !intent.supplier) {
      return { intents, needsFollowUp: 'Which supplier is this payment for? Kis supplier ko diya?' };
    }
  }

  return { intents };
}

// ============================================================
// DESCRIPTION FOR CONFIRMATION UI
// ============================================================

export function describeIntent(intent: ParsedIntent): string {
  switch (intent.type) {
    case 'customer_payment':
      return `Customer payment: PKR ${(intent.amount ?? 0).toLocaleString()} received${intent.customer ? ` from ${intent.customer}` : ''}`;
    case 'customer_order':
      return `New customer order${intent.customer ? ` for ${intent.customer}` : ''}${intent.amount ? ` — PKR ${intent.amount.toLocaleString()}` : ''}`;
    case 'purchase':
      return `Purchase: PKR ${(intent.amount ?? 0).toLocaleString()}${intent.material ? ` (${intent.material})` : ''}${intent.supplier ? ` from ${intent.supplier}` : ''}${intent.city ? `, ${intent.city}` : ''}`;
    case 'purchase_payment':
      return `Supplier payment: PKR ${(intent.amount ?? 0).toLocaleString()}${intent.supplier ? ` to ${intent.supplier}` : ''}`;
    case 'expense':
      return `Expense: ${intent.category} — PKR ${(intent.amount ?? 0).toLocaleString()}`;
    case 'salary_payment':
      return `Salary payment: PKR ${(intent.amount ?? 0).toLocaleString()}${intent.worker ? ` to ${intent.worker}` : ''}${intent.isAdvance ? ' (advance)' : ''}`;
    case 'contract_labour':
      return `Contract labour: ${intent.workType}${intent.worker ? ` — ${intent.worker}` : ''}${intent.paid ? ` — PKR ${intent.paid.toLocaleString()}` : ''}`;
    case 'query_cash':
      return 'Query: How much cash do we have?';
    case 'query_customer_balance':
      return `Query: Show ${intent.customer}'s balance`;
    case 'query_supplier_balance':
      return `Query: Show ${intent.supplier}'s supplier balance`;
    case 'query_today_sales':
      return "Query: What are today's sales?";
    case 'query_month_profit':
      return "Query: What is this month's profit?";
    case 'query_today_expenses':
      return "Query: What are today's expenses?";
    case 'query_pending_payments':
      return 'Query: What are the pending payments?';
    case 'query_help':
      return 'Query: Help / examples';
    default:
      return intent.reason ?? 'Unknown';
  }
}

export function isQueryIntent(type: IntentType): boolean {
  return type.startsWith('query_');
}

export function isActionIntent(type: IntentType): boolean {
  return !type.startsWith('query_') && type !== 'unknown';
}

export function needsConfirmation(type: IntentType): boolean {
  return isActionIntent(type);
}
