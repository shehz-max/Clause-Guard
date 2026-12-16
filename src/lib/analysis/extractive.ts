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
}

const RISK_PATTERNS: RiskPattern[] = [
  {
    title: 'Uncapped or unlimited liability',
    risk_type: 'LIABILITY',
    severity: 'high',
    pattern: /\b(unlimited liability|liability (is|shall be) unlimited|no cap on (its |the )?liability|liability[^.]{0,60}not (be )?limited|nothing[^.]{0,80}limits?[^.]{0,40}liability)\b/i,
    description: 'The text exposes a party to liability without a stated cap.',
    recommendation: 'Negotiate an aggregate liability cap tied to fees paid.',
  },
  {
    title: 'Broad indemnity obligation',
    risk_type: 'INDEMNIFICATION',
    severity: 'high',
    pattern: /\bindemnif(y|ies|ication)\b[^.]{0,120}\b(all|any|against)\b/i,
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
    pattern: /\bterminat\w+[^.]{0,80}\b(for convenience|without cause|at any time)\b/i,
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
    pattern: /\b(non[- ]compete|shall not compete|exclusiv(e|ity)|must not (provide|supply)[^.]{0,60}competitor)\b/i,
    description: 'A non-compete or exclusivity restriction appears in this section.',
    recommendation: 'Check scope, territory and duration against your other customers.',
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
    pattern: /\b(personal data breach|security breach|data breach)\b[^.]{0,100}\b(notif|within \d+ hours?)/i,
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
    pattern: /\b(as is|disclaims? (all )?warrant|no warrant\w+ (is|are) (given|made))\b/i,
    description: 'Warranties are disclaimed in this section.',
    recommendation: 'Check what service levels or remedies remain if the service fails.',
  },
];

function sentencesOf(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.;])\s+(?=[A-Z0-9(])/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 25);
}

function quoteOf(sentence: string): string {
  return sentence.length <= 240 ? sentence : `${sentence.slice(0, 237).trim()}...`;
}

/** Extractive risks for one group: pattern hits with exact quotes. */
export function extractiveRisks(group: MapGroup): any[] {
  const risks: any[] = [];
  const seen = new Set<string>();
  for (const unit of group.units) {
    for (const sentence of sentencesOf(unit.text)) {
      for (const rule of RISK_PATTERNS) {
        if (!rule.pattern.test(sentence)) continue;
        // False-positive guard (live hard-test defect): a capped
        // contract's standard carve-out ("nothing limits liability
        // for death/fraud") must not read as uncapped liability when
        // the same section states an aggregate cap.
        if (
          rule.title.startsWith('Uncapped') &&
          /\b(aggregate liability|liability cap|cap(ped)? at|shall not exceed|maximum aggregate|greater of[^.]{0,60}charges)\b/i.test(unit.text) &&
          !/\b(unlimited liability|liability (is|shall be) unlimited)\b/i.test(sentence)
        ) continue;
        const key = `${rule.title}|${unit.clauseTitle || ''}`;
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
