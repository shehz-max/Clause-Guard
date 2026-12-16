function isRefusal(content: string) { return /^NOT IN DOCUMENT\b/i.test(content.trim()) || /not present in the provided contract/i.test(content); }
function isFailure(content: string) { return /could not search this contract|could not verify a cited answer/i.test(content); }
export interface ScorecardMessage { role: string; content: string; citations?: unknown; created_at?: string }
export function computeQualityScorecard(messages: ScorecardMessage[]) {
  const questions = messages.filter(m => m.role === "user").length;
  const answers = messages.filter(m => m.role === "assistant");
  const refusals = answers.filter(m => isRefusal(m.content)).length;
  const failures = answers.filter(m => isFailure(m.content)).length;
  const cited = answers.filter(m => !isRefusal(m.content) && !isFailure(m.content) && Array.isArray(m.citations) && m.citations.length > 0).length;
  return {
    questions, answers: answers.length, refusals, failures, citedAnswers: cited,
    refusalRate: answers.length ? Math.round((refusals / answers.length) * 100) : null,
    // Denominator is ALL answers: refusals/failures are not cited
    // answers. Excluding them showed "100% cited" on the dashboard
    // while half the Ask answers were NOT IN DOCUMENT (live retest).
    citationCoverage: answers.length ? Math.round((cited / answers.length) * 100) : null,
    lastActivity: messages.map(m => m.created_at).filter(Boolean).sort().at(-1) || null,
    goldenTest: "not_recorded" as const,
  };
}
