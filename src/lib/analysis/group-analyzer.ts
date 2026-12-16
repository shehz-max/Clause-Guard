import { generateText } from 'ai';
import { parseLlmJson } from '../llm-json';
import { models } from '../groq';
import type { MapGroup, MapResult } from './map-reduce';

/**
 * One map call per chunk group: summary points, risks, clause
 * analyses and key dates for exactly the sections in the group.
 * Replaces five separate sampled calls (summary/risks/clauses/
 * comparisons/dates each re-reading a subset), which burst the
 * provider per-minute token limit and left most of a long contract
 * unreviewed.
 */
export async function analyzeGroup(group: MapGroup): Promise<MapResult> {
  const sections = group.units
    .map((u) => {
      const part = u.parts > 1 ? ` (part ${u.part} of ${u.parts})` : '';
      return `[chunk_id=${u.chunkId} clause=${u.clauseTitle || 'untitled'} page=${u.pageNumber ?? 'unknown'}${part}]\n${u.text}`;
    })
    .join('\n\n---\n\n');

  const prompt = `You are a contract review analyst. Review ONLY the contract sections below. Do not use outside knowledge, do not predict legal effect, and do not invent clauses, dates or obligations that are not in this text.

Return ONE JSON object with exactly these keys:
- "summary_points": array of 1-4 short plain-English points stating what these sections actually say (parties, subject, money, term, key obligations).
- "risks": array of risks found in these sections. Each: {"severity":"low"|"medium"|"high","title":short name,"description":1-2 sentences on the exposure in the text,"recommendation":specific action,"risk_type":one of INDEMNIFICATION, LIABILITY, TERMINATION, IP, CONFIDENTIALITY, PAYMENT, RENEWAL, JURISDICTION, WARRANTIES, DATA, GENERAL,"clause_title":exact clause heading above,"source_quote":exact short quote copied from that section proving the risk}. Only flag real exposure in the text: unlimited/uncapped liability or indemnity, one-sided termination, auto-renewal, missing cure/notice protection, IP transfer, payment/penalty burden, confidentiality or data exposure. If none, [].
- "clauses": array with ONE entry for EVERY titled section above: {"clause_title":exact heading,"plain_english":1-2 sentences on what it means,"is_standard":true only if narrowly drafted with no obvious one-sided burden in its own text, else false,"legal_summary":1 sentence on what the clause itself says it does,"key_terms":up to 5 terms actually in the text}.
- "key_dates": array of dates/deadlines in these sections. Each: {"label":short name,"date":"YYYY-MM-DD" if absolute else plain English like "90 days written notice","type":"absolute"|"relative","category":"expiry"|"renewal"|"payment"|"notice"|"milestone"|"other","chunk_id":exact chunk_id above,"source_quote":exact short quote copied from that chunk proving the date}. If none, [].

Respond ONLY with the JSON object. No markdown, no explanation.

SECTIONS:
${sections}
`;

  const { text } = await generateText({
    model: models.fast,
    prompt,
    maxTokens: 1800,
  });
  const parsed = parseLlmJson<any>(text);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Group analysis returned no JSON object');
  }
  return {
    group_index: group.index,
    chunk_ids: group.chunkIds,
    summary_points: Array.isArray(parsed.summary_points) ? parsed.summary_points : [],
    risks: Array.isArray(parsed.risks) ? parsed.risks : [],
    clauses: Array.isArray(parsed.clauses) ? parsed.clauses : [],
    key_dates: Array.isArray(parsed.key_dates) ? parsed.key_dates : [],
  };
}

/**
 * Reduce call: turn the per-group summary points (which together
 * cover the whole contract) into one executive summary. Small
 * input, small output. Caller falls back to a deterministic
 * assembly if this fails.
 */
export async function reduceSummary(points: string[], riskTitles: string[]): Promise<string> {
  const prompt = `Write a 3-5 sentence plain-English executive summary of a contract from these section-by-section notes, which together cover the whole document. State what the contract is, who it binds, the money/term if stated, and the main obligations. Do not add facts that are not in the notes. Do not give legal advice.

NOTES:
${points.map((p) => `- ${p}`).join('\n')}
${riskTitles.length ? `\nFLAGGED RISKS: ${riskTitles.slice(0, 8).join('; ')}` : ''}

Respond with the summary text only.`;
  const { text } = await generateText({
    model: models.fast,
    prompt,
    maxTokens: 400,
  });
  const summary = text.replace(/\s+/g, ' ').trim();
  if (summary.length < 40) throw new Error('Reduce summary too short');
  return summary;
}
