import type { IdentifiedRisk } from './risk-detector';
import { riskIdentityKey } from './map-reduce.ts';

export interface RiskScore {
  score: number;
  risk_level: 'low' | 'medium' | 'high';
  /** True when part of the contract was not fully analyzed: the
   *  score is capped and must be labelled degraded, never "100 /
   *  safe" over unreviewed sections (brutal-test fix). */
  degraded: boolean;
  score_basis: string;
}

/**
 * Risk score from verified/extractive risks. Duplicate-wording
 * risks on the same evidence penalise once. When analysis is
 * degraded (failed/provisional groups, evidence coverage <100%),
 * the score is capped at 69 — absence of flagged risks in the
 * sections that completed is not proof the rest is safe.
 */
export function calculateRiskScore(
  risks: IdentifiedRisk[],
  options: { degraded?: boolean; failedGroups?: number; coveragePercent?: number } = {},
): RiskScore {
  const degraded = !!options.degraded
    || (options.failedGroups ?? 0) > 0
    || (options.coveragePercent !== undefined && options.coveragePercent < 99);

  const seen = new Set<string>();
  let totalPenalty = 0;
  for (const risk of risks || []) {
    const key = riskIdentityKey(risk as any);
    if (seen.has(key)) continue;
    seen.add(key);
    const severity = String(risk.severity || '').toLowerCase();
    if (severity === 'high') totalPenalty += 30;
    else if (severity === 'medium') totalPenalty += 15;
    else totalPenalty += 5;
  }

  let score = Math.max(0, 100 - totalPenalty);
  if (degraded) score = Math.min(score, 69);
  const risk_level: 'low' | 'medium' | 'high' = score < 50 ? 'high' : score < 80 ? 'medium' : 'low';
  return {
    score,
    risk_level,
    degraded,
    score_basis: degraded
      ? 'Degraded analysis: score capped because part of the contract was not fully analyzed.'
      : 'Score from risks flagged across the fully analyzed contract.',
  };
}
