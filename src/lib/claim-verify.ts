/**
 * Claim-level verification (brutal-test fix, 16 Dec 2026).
 *
 * The old gates verified FORM: a citation marker in range, an
 * evidence_id that exists, a quote that is a substring. The claim
 * attached to that form was never checked, so "cap is USD 50,000
 * [1]" passed against a chunk saying 500,000, "may not terminate"
 * passed against "may terminate", and a risk titled "Uncapped
 * liability USD 999m" passed as verified against a termination
 * sentence. This module is the deterministic semantic layer:
 *
 *  - every number / amount / percentage / spelled number in the
 *    claim must appear (normalised) in the cited evidence;
 *  - every full date in the claim must appear in the evidence;
 *  - proper names and defined parties in the claim must appear in
 *    the evidence (wrong-chunk citations die here);
 *  - negation polarity per predicate must match: a claim negating
 *    a verb the evidence states affirmatively (or vice versa)
 *    fails;
 *  - party-role check: "<Party> may terminate" fails when the
 *    evidence only ever makes the OTHER party the subject of that
 *    verb (party swap);
 *  - content-word overlap (stemmed, synonym-canonicalised) must
 *    clear a floor, so free text laundered through a real
 *    evidence_id is caught or labelled unverified.
 *
 * This is not entailment — a paraphrase that flips meaning while
 * keeping numbers, parties, negation and vocabulary can still
 * pass. It closes the reproduced trap classes; an LLM judge is
 * the documented next layer, not a substitute for this one.
 */

// ------------------------------------------------------------------
// Stemming + synonyms (shared with retrieval relevance)
// ------------------------------------------------------------------

const IRREGULAR_STEMS: Record<string, string> = {
  governing: 'govern', governed: 'govern', governs: 'govern',
  termination: 'termin', terminate: 'termin', terminates: 'termin', terminated: 'termin', terminating: 'termin',
  indemnity: 'indemn', indemnify: 'indemn', indemnifies: 'indemn', indemnification: 'indemn', indemnified: 'indemn',
  liability: 'liabil', liabilities: 'liabil', liable: 'liabil',
  assignment: 'assign', assigns: 'assign', assigned: 'assign',
  renewal: 'renew', renews: 'renew', renewed: 'renew', renewing: 'renew',
  payment: 'pay', payments: 'pay', payable: 'pay', pays: 'pay', paid: 'pay',
  charges: 'charge', fees: 'fee', costs: 'cost', prices: 'price',
  notices: 'notice', notification: 'notice', notify: 'notice', notified: 'notice',
  obligations: 'oblig', obligation: 'oblig', obliged: 'oblig',
  confidentiality: 'confident', confidential: 'confident',
  jurisdiction: 'jurisdict', governing_law: 'govern',
  damages: 'damage', compensation: 'compens',
  arbitration: 'arbitr', arbitrate: 'arbitr',
  expiry: 'expir', expiration: 'expir', expires: 'expir', expired: 'expir',
  duration: 'durat', parties: 'party',
  increases: 'increas', increased: 'increas', increasing: 'increas',
  limits: 'limit', limited: 'limit', limiting: 'limit', limitation: 'limit',
  exceed: 'exceed', exceeds: 'exceed', exceeded: 'exceed', exceeding: 'exceed', proceed: 'proceed',
  rights: 'right', duties: 'duty',
  services: 'service', obligations_: 'oblig',
};

export function stemWord(raw: string): string {
  let w = raw.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!w) return w;
  if (IRREGULAR_STEMS[w]) return IRREGULAR_STEMS[w];
  if (w.length > 5 && w.endsWith('ation')) w = w.slice(0, -5);
  else if (w.length > 5 && w.endsWith('ition')) w = w.slice(0, -5);
  else if (w.length > 4 && w.endsWith('ment')) w = w.slice(0, -4);
  else if (w.length > 4 && w.endsWith('ness')) w = w.slice(0, -4);
  else if (w.length > 4 && w.endsWith('ity')) w = w.slice(0, -3);
  if (w.length > 4 && w.endsWith('ing')) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith('ied')) w = `${w.slice(0, -3)}y`;
  else if (w.length > 3 && w.endsWith('ed')) w = w.slice(0, -2);
  if (w.length > 3 && w.endsWith('ies')) w = `${w.slice(0, -3)}y`;
  else if (w.length > 3 && w.endsWith('es')) w = w.slice(0, -2);
  // Plural normalisation can land on an irregular form:
  // indemnities -> indemnity -> indemn; liabilities -> liability.
  if (IRREGULAR_STEMS[w]) return IRREGULAR_STEMS[w];
  else if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
  if (w.length > 4 && w.endsWith('e')) w = w.slice(0, -1);
  // Double-consonant collapse from -ing/-ed stripping (stopped->stop).
  if (/(.)\1$/.test(w) && w.length > 4) w = w.slice(0, -1);
  return w;
}

/** Synonym groups, canonical stem -> equivalent stems. Retrieval and
 *  overlap both expand through this so "exit" finds "terminate",
 *  "cap" finds "shall not exceed", "fee" finds "charges". */
export const SYNONYM_GROUPS: Record<string, string[]> = {
  termin: ['termin', 'exit', 'cancel', 'end', 'expir'],
  cap: ['cap', 'limit', 'maximum', 'ceiling', 'exceed'],
  fee: ['fee', 'charge', 'cost', 'price', 'amount'],
  law: ['law', 'legal', 'jurisdict'],
  govern: ['govern', 'jurisdict'],
  pay: ['pay', 'fee', 'charge'],
  notice: ['notice', 'notification'],
  renew: ['renew', 'extend', 'extension', 'continu'],
  assign: ['assign', 'transfer'],
  confidential: ['confident', 'secret', 'secrecy'],
  damage: ['damage', 'compens', 'loss'],
  party: ['party', 'side'],
  ip: ['ip', 'intellectual', 'property'],
  term: ['term', 'duration', 'durat', 'period'],
  maximum: ['maximum', 'cap', 'limit', 'exceed'],
  dollar: ['dollar', 'usd'],
  month: ['month', 'monthly'],
  year: ['year', 'annual', 'annually', 'annum'],
  increase: ['increas', 'raise', 'adjust', 'uplift'],
  breach: ['breach', 'default', 'violat'],
  cure: ['cure', 'remedy', 'remed'],
  dispute: ['dispute', 'arbitr', 'litigat'],
  own: ['own', 'ownership', 'title'],
  restrict: ['restrict', 'prohibit', 'forbid'],
};

const SYNONYM_LOOKUP = new Map<string, Set<string>>();
for (const [canonical, members] of Object.entries(SYNONYM_GROUPS)) {
  const set = new Set([canonical, ...members.map(stemWord)]);
  for (const member of set) {
    const existing = SYNONYM_LOOKUP.get(member) || new Set<string>();
    set.forEach((m) => existing.add(m));
    SYNONYM_LOOKUP.set(member, existing);
  }
}

export function expandStem(stem: string): Set<string> {
  return SYNONYM_LOOKUP.get(stem) || new Set([stem]);
}

export function tokenize(text: string): string[] {
  return String(text || '')
    .toLowerCase()
    .replace(/[’']/g, '')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

export function stemSet(text: string): Set<string> {
  return new Set(tokenize(text).map(stemWord).filter(Boolean));
}

// ------------------------------------------------------------------
// Numbers (digits, spelled, multipliers, percentages, currency)
// ------------------------------------------------------------------

const NUMBER_WORDS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
  eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13,
  fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18,
  nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60,
  seventy: 70, eighty: 80, ninety: 90,
};
const SCALE_WORDS: Record<string, number> = {
  hundred: 100, thousand: 1_000, million: 1_000_000, billion: 1_000_000_000,
};
const ORDINAL_WORDS: Record<string, number> = {
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7,
  eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12, thirteenth: 13,
  fourteenth: 14, fifteenth: 15, sixteenth: 16, seventeenth: 17,
  eighteenth: 18, nineteenth: 19, twentieth: 20, thirtieth: 30,
};

/** Parse a spelled number starting at tokens[i]; returns value+length. */
export function parseSpelledNumber(tokens: string[], i: number): { value: number; length: number } | null {
  let value = 0;
  let current = 0;
  let length = 0;
  let saw = false;
  for (let j = i; j < tokens.length; j++) {
    const t = tokens[j];
    if (t === 'and' && saw && j + 1 < tokens.length && (NUMBER_WORDS[tokens[j + 1]] !== undefined)) {
      length++;
      continue;
    }
    if (NUMBER_WORDS[t] !== undefined) {
      current += NUMBER_WORDS[t];
      saw = true;
      length++;
    } else if (t === 'hundred' && saw) {
      current = (current || 1) * 100;
      length++;
    } else if (SCALE_WORDS[t] !== undefined && t !== 'hundred' && saw) {
      value += (current || 1) * SCALE_WORDS[t];
      current = 0;
      length++;
    } else if (ORDINAL_WORDS[t] !== undefined && !saw) {
      return { value: ORDINAL_WORDS[t], length: 1 };
    } else {
      break;
    }
  }
  if (!saw) return null;
  return { value: value + current, length };
}

const MULTIPLIERS: Record<string, number> = {
  k: 1_000, thousand: 1_000, m: 1_000_000, mn: 1_000_000, million: 1_000_000,
  bn: 1_000_000_000, billion: 1_000_000_000,
};

/**
 * All normalised numeric values in text. "USD 500,000", "500k",
 * "$0.5 million", "ninety (90)", "twelve months", "2.5%" all
 * normalise to plain values so claim/evidence comparison is
 * format-blind. Clause numbers (20.3) are kept as their parts too,
 * so "Clause 20" matches a chunk headed "20. Termination".
 */
export function extractNumbers(text: string): Set<number> {
  const out = new Set<number>();
  const lower = ` ${String(text || '').toLowerCase()} `;
  // Digit forms with optional multiplier / percent.
  const digitRe = /(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)\s*(%|percent|k\b|m\b|mn\b|bn\b|thousand\b|million\b|billion\b)?/g;
  for (const match of lower.matchAll(digitRe)) {
    const base = parseFloat(match[1].replace(/,/g, ''));
    if (!Number.isFinite(base)) continue;
    const suffix = match[2];
    if (suffix && MULTIPLIERS[suffix]) out.add(base * MULTIPLIERS[suffix]);
    else out.add(base);
    // Decimal clause numbers: also register integer parts.
    if (match[1].includes('.') && !suffix) {
      match[1].split('.').forEach((part) => out.add(parseFloat(part)));
    }
  }
  // Spelled forms (skip when immediately followed by "(90)" twin —
  // both register the same value anyway, harmless).
  const tokens = tokenize(text);
  for (let i = 0; i < tokens.length; i++) {
    const parsed = parseSpelledNumber(tokens, i);
    if (parsed && parsed.length > 0) {
      // A lone "one"/"a"-like word is usually an article, not a
      // quantity claim; only register spelled numbers that are
      // compound, scaled, ordinal, or followed by a unit/period.
      const next = tokens[i + parsed.length] || '';
      const unitLike = /^(day|week|month|year|hour|business|calendar|percent|dollar|usd|time|period|notice)/.test(next);
      if (parsed.length > 1 || parsed.value >= 2 || unitLike) out.add(parsed.value);
      i += parsed.length - 1;
    }
  }
  return out;
}

// ------------------------------------------------------------------
// Dates
// ------------------------------------------------------------------

const MONTH_NUMBER: Record<string, number> = {
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7,
  august: 8, september: 9, october: 10, november: 11, december: 12,
  jan: 1, feb: 2, mar: 3, apr: 4, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9,
  oct: 10, nov: 11, dec: 12,
};

/** Full dates as "YYYY-MM-DD". Ambiguous numeric dates register
 *  BOTH readings (03/01/2027 -> Mar 1 and Jan 3) so a claim is not
 *  failed for the other convention; the ambiguity itself is a
 *  documented limit, silently dropping the date was worse. */
export function extractDates(text: string): Set<string> {
  const out = new Set<string>();
  const t = String(text || '');
  const pad = (n: number) => String(n).padStart(2, '0');
  for (const m of t.matchAll(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g)) {
    out.add(`${m[1]}-${pad(+m[2])}-${pad(+m[3])}`);
  }
  for (const m of t.matchAll(/\b(\d{1,2})[/.](\d{1,2})[/.](\d{4})\b/g)) {
    const a = +m[1]; const b = +m[2]; const y = m[3];
    if (a >= 1 && a <= 12 && b >= 1 && b <= 31) out.add(`${y}-${pad(a)}-${pad(b)}`);
    if (b >= 1 && b <= 12 && a >= 1 && a <= 31) out.add(`${y}-${pad(b)}-${pad(a)}`);
  }
  const monthAlt = Object.keys(MONTH_NUMBER).join('|');
  for (const m of t.toLowerCase().matchAll(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${monthAlt})\\.?\\s+(\\d{4})\\b`, 'g'))) {
    out.add(`${m[3]}-${pad(MONTH_NUMBER[m[2]])}-${pad(+m[1])}`);
  }
  for (const m of t.toLowerCase().matchAll(new RegExp(`\\b(${monthAlt})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b`, 'g'))) {
    out.add(`${m[3]}-${pad(MONTH_NUMBER[m[1]])}-${pad(+m[2])}`);
  }
  // Spelled day: "first day of March 2027" / "1st March" covered above.
  const tokens = tokenize(t);
  for (let i = 0; i < tokens.length; i++) {
    const day = ORDINAL_WORDS[tokens[i]] ?? (tokens[i] === 'twenty' && tokens[i + 1] === 'first' ? 21 : undefined);
    if (!day) continue;
    const window = tokens.slice(i, i + 6);
    const monthTok = window.find((w) => MONTH_NUMBER[w] !== undefined);
    const yearTok = window.find((w) => /^\d{4}$/.test(w));
    if (monthTok && yearTok) out.add(`${yearTok}-${pad(MONTH_NUMBER[monthTok])}-${pad(day)}`);
  }
  return out;
}

// ------------------------------------------------------------------
// Proper names / parties
// ------------------------------------------------------------------

export const PARTY_WORDS = new Set([
  'customer', 'supplier', 'provider', 'client', 'company', 'licensor',
  'licensee', 'buyer', 'seller', 'employer', 'employee', 'contractor',
  'vendor', 'consultant', 'landlord', 'tenant', 'borrower', 'lender',
  'investor', 'founder', 'partner', 'distributor', 'reseller', 'agent',
  'principal', 'guarantor', 'insurer', 'insured', 'developer', 'owner',
]);

const PROPER_STOP = new Set([
  'the', 'this', 'that', 'these', 'those', 'each', 'either', 'both', 'any',
  'all', 'no', 'not', 'if', 'when', 'where', 'under', 'section', 'clause',
  'schedule', 'article', 'appendix', 'exhibit', 'notice', 'term', 'party',
  'parties', 'agreement', 'contract', 'services', 'service', 'usd', 'eur',
  'gbp', 'january', 'february', 'march', 'april', 'may', 'june', 'july',
  'august', 'september', 'october', 'november', 'december', 'here', 'there',
  'it', 'its', 'he', 'she', 'they', 'we', 'you', 'in', 'on', 'for', 'and',
  'but', 'or', 'as', 'at', 'by', 'to', 'of', 'a', 'an', 'is', 'are', 'was',
  'shall', 'will', 'must', 'may', 'can', 'should', 'would', 'however',
  'therefore', 'additionally', 'furthermore', 'law', 'laws', 'general',
  'termination', 'liability', 'confidentiality', 'payment', 'charges',
  'governing', 'definitions', 'background', 'recitals', 'whereas', 'now',
]);

/** Capitalised names + defined-party words in a claim. Sentence-
 *  initial words are skipped unless they are party words or part of
 *  a capitalised run, so "Either side can exit" invents no name. */
export function extractProperNames(text: string): Set<string> {
  const out = new Set<string>();
  const cleaned = String(text || '').replace(/\[\d+\]/g, ' ');
  const sentences = cleaned.split(/(?<=[.!?;])\s+|\n+/);
  for (const sentence of sentences) {
    const words = sentence.split(/\s+/).filter(Boolean);
    words.forEach((raw, idx) => {
      const word = raw.replace(/^[^A-Za-z]+|[^A-Za-z&.'-]+$/g, '');
      if (!word) return;
      const lower = word.toLowerCase().replace(/'s$/, '');
      if (PARTY_WORDS.has(lower)) { out.add(lower); return; }
      const isCapitalised = /^[A-Z]/.test(word) && /[a-z]/.test(word.slice(1) || 'x');
      const isAcronym = /^[A-Z]{2,}$/.test(word);
      if (!isCapitalised && !isAcronym) return;
      if (PROPER_STOP.has(lower)) return;
      if (idx === 0 && !isAcronym) {
        // Sentence-initial: only a name if the next word is also
        // capitalised (a run like "Acme Ltd shall...").
        const next = (words[idx + 1] || '').replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '');
        if (!/^[A-Z]/.test(next)) return;
      }
      out.add(lower);
    });
  }
  return out;
}

// ------------------------------------------------------------------
// Negation + party-role
// ------------------------------------------------------------------

const NEGATION_CUES = new Set([
  'not', 'no', 'never', 'nothing', 'neither', 'nor', 'without', 'cannot',
  'cant', 'wont', 'doesnt', 'dont', 'isnt', 'arent', 'shallnt', 'mustnt',
  'none', 'nowhere', 'hardly',
]);
const AUXILIARIES = new Set([
  'shall', 'will', 'may', 'must', 'can', 'could', 'should', 'would', 'be',
  'is', 'are', 'was', 'were', 'been', 'being', 'to', 'the', 'a', 'an', 'any',
  'either', 'both', 'each', 'other', 'further', 'longer', 'more', 'right',
  'rights', 'obligation', 'duty', 'required', 'permitted', 'allowed',
  'entitled', 'have', 'has', 'had', 'do', 'does', 'did', 'in', 'of', 'for',
  'under', 'this', 'that', 'such', 'its', 'their', 'his', 'her',
]);

/** Stems negated in text: the first content word after a cue
 *  ("may not terminate" -> termin, "no termination fee" -> termin,
 *  "without notice" -> notice, "nothing limits" -> limit). */
export function negatedStems(text: string): Set<string> {
  const tokens = tokenize(text);
  const out = new Set<string>();
  tokens.forEach((token, i) => {
    if (!NEGATION_CUES.has(token)) return;
    for (let j = i + 1; j < Math.min(tokens.length, i + 5); j++) {
      if (AUXILIARIES.has(tokens[j])) continue;
      out.add(stemWord(tokens[j]));
      // Also the following noun ("no early termination fee" negates
      // the fee as much as the termination).
      const nextWord = tokens[j + 1];
      if (nextWord && !AUXILIARIES.has(nextWord)
        && !['usd', 'eur', 'gbp', 'dollar', 'dollars', 'percent'].includes(nextWord)
        && !/^\d+$/.test(nextWord)) out.add(stemWord(nextWord));
      break;
    }
  });
  return out;
}

const MODALS = new Set(['may', 'shall', 'will', 'must', 'can', 'could', 'should', 'would', 'is', 'are', 'has', 'have']);

/** (party, verbStem) subject pairs + wildcard flag for
 *  either/each/both party subjects. */
export function partySubjects(text: string): { pairs: Set<string>; wildcardVerbs: Set<string> } {
  const tokens = tokenize(text);
  const pairs = new Set<string>();
  const wildcardVerbs = new Set<string>();
  tokens.forEach((token, i) => {
    const isParty = PARTY_WORDS.has(token);
    const isWildcard =
      token === 'party' && ['either', 'each', 'both', 'any', 'neither'].includes(tokens[i - 1] || '');
    if (!isParty && !isWildcard) return;
    // Verb after optional modal/auxiliary/negation.
    for (let j = i + 1; j < Math.min(tokens.length, i + 5); j++) {
      if (MODALS.has(tokens[j]) || NEGATION_CUES.has(tokens[j]) || AUXILIARIES.has(tokens[j])) continue;
      const verb = stemWord(tokens[j]);
      if (isWildcard) wildcardVerbs.add(verb);
      else pairs.add(`${token}|${verb}`);
      break;
    }
  });
  return { pairs, wildcardVerbs };
}

// ------------------------------------------------------------------
// The verifier
// ------------------------------------------------------------------

export interface ClaimVerification {
  ok: boolean;
  /** Hard failures: invented number/date/name, negation or party flip. */
  hardFailures: string[];
  /** Content-word overlap 0..1 (stemmed, synonym-expanded). */
  overlap: number;
  reasons: string[];
}

const CONTENT_STOP = new Set([
  'the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'on', 'for', 'with',
  'by', 'at', 'as', 'is', 'are', 'was', 'were', 'be', 'been', 'this',
  'that', 'these', 'those', 'it', 'its', 'under', 'per', 'any', 'all',
  'each', 'either', 'both', 'other', 'such', 'than', 'then', 'if', 'when',
  'shall', 'will', 'may', 'must', 'can', 'should', 'would', 'could',
  'agreement', 'contract', 'clause', 'section', 'party', 'parties',
  'here', 'there', 'into', 'from', 'after', 'before', 'during', 'within',
  'upon', 'about', 'over', 'between', 'also', 'only', 'not', 'no',
]);

export function contentStems(text: string): string[] {
  return tokenize(String(text || '').replace(/\[\d+\]/g, ' '))
    .filter((t) => !CONTENT_STOP.has(t) && t.length >= 3 && !/^\d+$/.test(t))
    .map(stemWord)
    .filter(Boolean);
}

export function verifyClaim(
  claim: string,
  evidenceText: string,
  options: { minOverlap?: number } = {},
): ClaimVerification {
  const hardFailures: string[] = [];
  const evidence = String(evidenceText || '');
  const evidenceLower = evidence.toLowerCase();
  const evidenceStems = stemSet(evidence);

  // Numbers: every claim number must exist in evidence.
  const evidenceNumbers = extractNumbers(evidence);
  for (const n of extractNumbers(claim)) {
    if (!evidenceNumbers.has(n)) hardFailures.push(`number ${n} not in cited evidence`);
  }
  // Dates.
  const evidenceDates = extractDates(evidence);
  for (const d of extractDates(claim)) {
    if (!evidenceDates.has(d)) hardFailures.push(`date ${d} not in cited evidence`);
  }
  // Proper names / parties.
  for (const name of extractProperNames(claim)) {
    if (!evidenceLower.includes(name)) {
      hardFailures.push(`name "${name}" not in cited evidence`);
    }
  }
  // Negation polarity per predicate.
  const claimNegated = negatedStems(claim);
  const evidenceNegated = negatedStems(evidence);
  const claimStems = stemSet(claim);
  for (const stem of claimNegated) {
    const expanded = expandStem(stem);
    const evidenceHasAffirmative = [...expanded].some(
      (s) => evidenceStems.has(s) && !evidenceNegated.has(s),
    );
    const evidenceAlsoNegates = [...expanded].some((s) => evidenceNegated.has(s));
    if (evidenceHasAffirmative && !evidenceAlsoNegates) {
      hardFailures.push(`negation flip: claim negates "${stem}" but evidence states it affirmatively`);
    }
  }
  for (const stem of evidenceNegated) {
    if (claimNegated.has(stem)) continue;
    // Cap idiom: "shall not exceed USD 500,000" negates "exceed",
    // but the affirmative paraphrase "the cap is USD 500,000" is
    // the same claim, not a negation flip. Only an exact-stem
    // affirmative statement conflicts here.
    if (['exceed', 'cap', 'limit', 'maximum', 'ceiling'].includes(stem) && !claimStems.has(stem)) continue;
    const expanded = expandStem(stem);
    const claimStatesAffirmative = [...expanded].some((s) => claimStems.has(s));
    const evidenceAlsoAffirmative = [...expanded].some(
      (s) => evidenceStems.has(s) && !evidenceNegated.has(s),
    );
    if (claimStatesAffirmative && !evidenceAlsoAffirmative) {
      hardFailures.push(`negation flip: evidence negates "${stem}" but claim states it affirmatively`);
    }
  }
  // Party-role: claim subject must be a subject of that verb in
  // evidence (or evidence uses either/each party for it).
  const claimSubjects = partySubjects(claim);
  const evidenceSubjects = partySubjects(evidence);
  for (const pair of claimSubjects.pairs) {
    const [party, verb] = pair.split('|');
    const expandedVerbs = expandStem(verb);
    const evidenceHasPair = [...expandedVerbs].some((v) => evidenceSubjects.pairs.has(`${party}|${v}`));
    const evidenceWildcard = [...expandedVerbs].some((v) => evidenceSubjects.wildcardVerbs.has(v));
    const evidenceOtherParty = [...evidenceSubjects.pairs].some((p) => {
      const [ep, ev] = p.split('|');
      return ep !== party && expandedVerbs.has(ev);
    });
    if (!evidenceHasPair && !evidenceWildcard && evidenceOtherParty) {
      hardFailures.push(`party swap: claim makes "${party}" the subject of "${verb}" but evidence gives that role to another party`);
    }
  }
  // Overlap.
  const stems = [...new Set(contentStems(claim))];
  const matched = stems.filter((s) => [...expandStem(s)].some((e) => evidenceStems.has(e)));
  const overlap = stems.length ? matched.length / stems.length : 0;
  const minOverlap = options.minOverlap ?? 0.35;
  const reasons = [...hardFailures];
  if (stems.length >= 3 && overlap < minOverlap) {
    reasons.push(`low evidence overlap ${(overlap * 100).toFixed(0)}% (floor ${(minOverlap * 100).toFixed(0)}%)`);
  }
  return { ok: reasons.length === 0, hardFailures, overlap, reasons };
}
