import type { MapGroup, MapResult } from './map-reduce';

/**
 * Deterministic extractive fallback for a map group whose LLM calls
 * failed on every provider (quota exhaustion is the usual cause on
 * free tiers). Keyword patterns over the group's own sentences flag
 * the classic exposures with an exact source quote, so a failed
 * group never silently contributes "0 risks" to a contract that
 * plainly contains uncapped liability, indemnities or auto-renewal.
 * Clauses are backfilled extractively by mergeClauses; summary
 * points quote each titled section's opening sentence. Everything
 * here is labelled extractive — it is a safety net, not analysis.
 */

interface RiskPattern {
  title: string;
  risk_type: string;
  severity: 'low' | 'medium' | 'high';
  pattern: RegExp;
  description: string;
  recommendation: string;
  /** True when negation IS the risk ("nothing limits liability",
   *  "shall not compete", "no warranty given"): the negation guard
   *  must not suppress these. */
  negationIsRisk?: boolean;
}

const RISK_PATTERNS: RiskPattern[] = [
  {
    title: 'Uncapped or unlimited liability',
    risk_type: 'LIABILITY',
    severity: 'high',
    pattern: /\b(unlimited liability|liability (is|shall be) unlimited|no cap on (its |the )?liability|liability[^.]{0,40}not (be )?limited in amount|nothing[^.]{0,80}limits?[^.]{0,40}liability)\b/i,
    description: 'The text exposes a party to liability without a stated cap.',
    recommendation: 'Negotiate an aggregate liability cap tied to fees paid.',
    negationIsRisk: true,
  },
  {
    title: 'Broad indemnity obligation',
    risk_type: 'INDEMNIFICATION',
    severity: 'high',
    pattern: /\b(shall|must|will|agrees? to|undertakes? to)\s+(fully\s+)?indemnif\w+\b|\bindemnif\w+\s+(the|each|any)\b[^.]{0,80}\b(against|from|for)\b/i,
    description: 'An indemnity obligation appears in this section; check its scope and any cap.',
    recommendation: 'Narrow the indemnity to third-party claims caused by the indemnifying party and cap it.',
  },
  {
    title: 'Auto-renewal',
    risk_type: 'RENEWAL',
    severity: 'medium',
    pattern: /\b(auto(matic(ally)?)?[- ]renew|renews automatically|automatically renew)\b/i,
    description: 'The contract renews automatically unless notice is given in time.',
    recommendation: 'Diary the non-renewal notice deadline and confirm the notice window.',
  },
  {
    title: 'Termination for convenience',
    risk_type: 'TERMINATION',
    severity: 'medium',
    pattern: /\bterminat\w+[^.]{0,80}\b(for convenience|without cause|for any reason)\b/i,
    description: 'A party may terminate without cause; check the notice period and any exit fees.',
    recommendation: 'Confirm notice period, exit fees and transition assistance before signing.',
  },
  {
    title: 'Early termination fee',
    risk_type: 'TERMINATION',
    severity: 'medium',
    pattern: /\b(early termination (fee|charge|payment)|termination fee)\b/i,
    description: 'Leaving early triggers a fee under this section.',
    recommendation: 'Model the fee at each contract year and negotiate a declining schedule.',
  },
  {
    title: 'Price increase right',
    risk_type: 'PAYMENT',
    severity: 'medium',
    pattern: /\b(increase|raise|adjust)\w*\b[^.]{0,60}\b(fees?|charges?|prices?)\b/i,
    description: 'Fees can be increased during the term under this section.',
    recommendation: 'Cap annual increases (e.g. CPI) and require advance written notice.',
  },
  {
    title: 'Late payment interest or penalty',
    risk_type: 'PAYMENT',
    severity: 'low',
    pattern: /\b(late payment|overdue)[^.]{0,80}\b(interest|penalt|%\s*per|per month)\b/i,
    description: 'Late payment carries interest or a penalty.',
    recommendation: 'Confirm the rate and any grace period match your payment cycle.',
  },
  {
    title: 'IP assignment',
    risk_type: 'IP',
    severity: 'medium',
    pattern: /\b(assigns?|assignment of|transfers?)\b[^.]{0,80}\b(intellectual property|all rights|ownership)\b/i,
    description: 'Intellectual property rights are assigned or transferred in this section.',
    recommendation: 'Carve out pre-existing IP and background tools from the assignment.',
  },
  {
    title: 'Non-compete or exclusivity',
    risk_type: 'GENERAL',
    severity: 'medium',
    pattern: /\b(non[- ]compete|shall not compete|exclusive (supplier|provider|distributor|reseller|services?)|exclusivity (obligation|restriction|period)|must not (provide|supply)[^.]{0,60}competitor)\b/i,
    description: 'A non-compete or exclusivity restriction appears in this section.',
    recommendation: 'Check scope, territory and duration against your other customers.',
    negationIsRisk: true,
  },
  {
    title: 'Non-solicitation',
    risk_type: 'GENERAL',
    severity: 'low',
    pattern: /\bnon[- ]solicit/i,
    description: 'Staff or customer non-solicitation applies under this section.',
    recommendation: 'Confirm the restricted period and who counts as solicited.',
  },
  {
    title: 'Confidentiality survival',
    risk_type: 'CONFIDENTIALITY',
    severity: 'low',
    pattern: /\bconfidential\w*\b[^.]{0,100}\b(surviv\w+|for (a period of )?\d+ years?|indefinite)/i,
    description: 'Confidentiality obligations survive for a stated period after termination.',
    recommendation: 'Confirm the survival period is workable for your record retention.',
  },
  {
    title: 'Data breach notification duty',
    risk_type: 'DATA',
    severity: 'medium',
    pattern: /\b(personal data breach|security breach|data breach)\b[^.]{0,100}\bwithin (24|48) hours?\b/i,
    description: 'A breach notification duty with a deadline applies.',
    recommendation: 'Confirm your incident process can meet the notification window.',
  },
  {
    title: 'Unilateral change right',
    risk_type: 'GENERAL',
    severity: 'medium',
    pattern: /\b(may|reserves the right to)\b[^.]{0,60}\b(modify|change|amend|update)\b[^.]{0,60}\b(terms|agreement|services?)\b[^.]{0,60}\b(at any time|without notice|in its (sole )?discretion)\b/i,
    description: 'One party can change terms or services unilaterally.',
    recommendation: 'Require advance notice and a termination right if changes are material.',
  },
  {
    title: 'Warranty disclaimer',
    risk_type: 'WARRANTIES',
    severity: 'low',
    pattern: /\b((services?|software|platform|deliverables?) (is|are) provided .as is.|disclaims? (all )?warrant|no warrant\w+ (is|are) (given|made))\b/i,
    description: 'Warranties are disclaimed in this section.',
    recommendation: 'Check what service levels or remedies remain if the service fails.',
    negationIsRisk: true,
  },
  {
    title: 'Liquidated damages',
    risk_type: 'PAYMENT',
    severity: 'medium',
    pattern: /\bliquidated damages\b/i,
    description: 'Liquidated damages are payable under this section; check the trigger and daily/aggregate amount.',
    recommendation: 'Cap liquidated damages in aggregate and confirm they are the exclusive remedy for the delay.',
  },
  {
    title: 'Binding arbitration',
    risk_type: 'JURISDICTION',
    severity: 'low',
    pattern: /\b(binding arbitration|resolved by arbitration|arbitration in)\b/i,
    description: 'Disputes go to binding arbitration under this section; check seat, rules and cost allocation.',
    recommendation: 'Confirm the arbitration seat and rules are workable and carve out injunctive relief.',
  },
  {
    title: 'Jury trial waiver',
    risk_type: 'JURISDICTION',
    severity: 'low',
    pattern: /\b(waiv\w+[^.]{0,40}jury|jury trial[^.]{0,30}waiv)/i,
    description: 'A jury trial waiver appears in this section.',
    recommendation: 'Confirm the waiver is mutual and understood before signing.',
    negationIsRisk: true,
  },
  {
    title: 'Assignment without consent',
    risk_type: 'GENERAL',
    severity: 'medium',
    pattern: /\bassign\w*\b[^.]{0,80}\bwithout (the )?(prior )?(written )?consent\b/i,
    description: 'A party may assign without consent under this section.',
    recommendation: 'Require consent for assignment except to a successor in a genuine sale of business.',
  },
];

function sentencesOf(text: string): string[] {
  const out: string[] = [];
  for (const rawLine of String(text || '').split(/\n+/)) {
    const line = rawLine.replace(/\s+/g, ' ').trim();
    if (!line) continue;
    if (line.includes('|')) { out.push(line); continue; }
    const masked = line.replace(/(\d)\.(\d)/g, '$1\u0001$2');
    for (const part of masked.split(/(?<=[.!?])\s+(?=[A-Z0-9("])/)) {
      const sentence = part.replace(/\u0001/g, '.').trim();
      if (sentence.length >= 12) out.push(sentence);
    }
  }
  return out;
}

function quoteOf(sentence: string): string {
  return sentence; // full sentence, never truncated
}

/**
 * Negation guard (brutal-test fix): the keyword patterns were
 * negation-blind — "shall NOT auto-renew", "no early termination
 * fee", "shall not increase fees" and "does not assign IP" all
 * flagged as the risk they expressly exclude. A negation cue in
 * the words immediately before the pattern match suppresses the
 * hit, unless the pattern's negation IS the risk (uncapped
 * liability, non-compete, warranty disclaimer).
 */
const NEGATION_BEFORE = /\b(not|no|never|nothing|neither|nor|without|cannot|does not|do not|shall not|must not|may not|will not|is not|are not)\b[^.;]{0,60}$/i;

export function isNegatedMatch(sentence: string, matchIndex: number): boolean {
  const before = sentence.slice(Math.max(0, matchIndex - 80), matchIndex);
  return NEGATION_BEFORE.test(before);
}

/** Extractive risks for one group: pattern hits with exact quotes. */
export function extractiveRisks(group: MapGroup): any[] {
  const risks: any[] = [];
  const groupText = group.units.map((u) => u.text).join(' ');
  const seen = new Set<string>();
  for (const unit of group.units) {
    for (const sentence of sentencesOf(unit.text)) {
      for (const rule of RISK_PATTERNS) {
        const match = rule.pattern.exec(sentence);
        if (!match) continue;
        if (!rule.negationIsRisk && isNegatedMatch(sentence, match.index)) continue;
        // False-positive guard (live hard-test defect): a capped
        // contract's standard carve-out ("nothing limits liability
        // for death/fraud") must not read as uncapped liability when
        // the same section states an aggregate cap.
        if (
          rule.title.startsWith('Uncapped') &&
          /\b(aggregate liability|liability cap|cap(ped)? at|shall not exceed|maximum aggregate|greater of[^.]{0,60}charges)\b/i.test(groupText) &&
          !/\b(unlimited liability|liability (is|shall be) unlimited)\b/i.test(sentence)
        ) continue;
        // False-positive guards: a capped, negligence-scoped
        // indemnity, a CPI-capped fee increase and an affiliate-only
        // assignment are negotiated protections, not the generic
        // exposure these patterns name.
        if (rule.title.startsWith('Broad indemnity') &&
            /\b(capped at|shall not exceed|limited to|only to the extent|caused by (its|the) (negligence|wilful|willful))\b/i.test(sentence) &&
            !/\b(any and all|all losses|unlimited|uncapped)\b/i.test(sentence)) continue;
        if (rule.title.startsWith('Price increase') &&
            /\b(capped at|not exceed|no more than)\b[^.]{0,60}\b(cpi|index|\d+(\.\d+)?\s*%)/i.test(sentence)) continue;
        if (rule.title.startsWith('Assignment without') &&
            /\b(affiliate|successor|sale of (its|the) business|internal reorganisation|internal reorganization)\b/i.test(sentence) &&
            !/\b(any third party|any person|freely)\b/i.test(sentence)) continue;
        // One extractive card per pattern per clause: every
        // "indemnify" sentence in a section is the same generic
        // finding, not a new risk. mergeRisks consolidates the
        // same generic finding across clauses with occurrences.
        const key = `${rule.title}|${unit.chunkId}`;
        if (seen.has(key)) continue;
        seen.add(key);
        risks.push({
          severity: rule.severity,
          title: rule.title,
          description: rule.description,
          recommendation: rule.recommendation,
          risk_type: rule.risk_type,
          clause_title: unit.clauseTitle || 'Untitled section',
          source_quote: quoteOf(sentence),
          chunk_id: unit.chunkId,
          page_number: unit.pageNumber,
          verified: false,
          verification_status: 'unverified',
          extractive_fallback: true,
        });
      }
    }
  }
  return risks;
}

/**
 * Full extractive MapResult for a group that exhausted LLM retries.
 * Risks come from keyword patterns, summary points from section
 * openings; clauses are backfilled by mergeClauses from chunk text.
 */
export function extractiveGroupResult(group: MapGroup, provisional = false): MapResult {
  const summary_points = group.units
    .filter((u) => u.clauseTitle)
    .map((u) => {
      const first = sentencesOf(u.text)[0];
      return first
        ? `Section "${u.clauseTitle}": ${quoteOf(first)}`
        : `Section "${u.clauseTitle}" is present; detailed analysis of it did not complete.`;
    });
  return {
    group_index: group.index,
    chunk_ids: group.chunkIds,
    provisional,
    summary_points,
    risks: extractiveRisks(group),
    clauses: [],
    key_dates: [],
  };
}
