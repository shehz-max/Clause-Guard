import { generateText } from 'ai';
import { parseLlmJson } from '../llm-json';
import { models } from '../groq';
import { generateGeminiText } from '../gemini';
import type { MapGroup, MapResult } from './map-reduce';
import { buildEvidence, evidencePromptBlock, verifyGroupFindings } from './evidence';

export type AnalysisProvider = 'gemini' | 'groq';

/**
 * Parallel task-routing (best-backend): groups alternate providers
 * so Gemini and Groq work at the same time instead of the old
 * serial fallback (Gemini fails -> only then Groq starts, doubling
 * latency and burning one quota before touching the other).
 * Each call still falls back to the other provider on error.
 * Free-tier honest: Groq free TPM is small, so Groq groups use the
 * fast model with a tighter output cap; evidence IDs (not quotes)
 * keep outputs small on both providers.
 */
async function generateWithProvider(
  provider: AnalysisProvider,
  prompt: string,
  maxTokens: number,
  json: boolean,
): Promise<string> {
  if (provider === 'gemini') {
    return generateGeminiText(prompt, { json, maxOutputTokens: maxTokens });
  }
  const { text } = await generateText({
    model: models.fast,
    prompt,
    maxTokens,
    ...(json
      ? { providerOptions: { groq: { structuredOutputs: false } } }
      : {}),
  } as any);
  return text;
}

async function generateAnalysisText(
  prompt: string,
  options: { json?: boolean; maxTokens: number; provider?: AnalysisProvider },
): Promise<string> {
  const primary = options.provider || 'gemini';
  const fallback: AnalysisProvider = primary === 'gemini' ? 'groq' : 'gemini';
  try {
    return await generateWithProvider(primary, prompt, options.maxTokens, !!options.json);
  } catch (err: any) {
    console.error(
      `[Analysis] ${primary} generation failed, falling back to ${fallback}:`,
      err?.message || err,
    );
    return generateWithProvider(fallback, prompt, options.maxTokens, !!options.json);
  }
}

function groupPrompt(group: MapGroup): string {
  const evidence = buildEvidence(group);
  const sections = evidencePromptBlock(group, evidence);
  return `You are a contract review analyst. Review ONLY the contract sections below. Do not use outside knowledge, do not predict legal effect, and do not invent clauses, dates or obligations that are not in this text.

Every sentence is labelled with an evidence ID like [E12]. Cite evidence IDs only — NEVER copy quotes into your answer; the server attaches the exact quote itself.

Return ONE JSON object with exactly these keys:
- "summary_points": array of 1-4 short plain-English points stating what these sections actually say (parties, subject, money, term, key obligations).
- "risks": array of risks found in these sections. Each: {"severity":"low"|"medium"|"high","title":short name,"description":1-2 sentences on the exposure in the text,"recommendation":specific action,"risk_type":one of INDEMNIFICATION, LIABILITY, TERMINATION, IP, CONFIDENTIALITY, PAYMENT, RENEWAL, JURISDICTION, WARRANTIES, DATA, GENERAL,"evidence_ids":["E12"]}. Only flag real exposure in the text: unlimited/uncapped liability or indemnity, one-sided termination, auto-renewal, missing cure/notice protection, IP transfer, payment/penalty burden, confidentiality or data exposure. A liability cap with standard carve-outs (death, fraud) is NOT uncapped liability. If none, [].
- "clauses": array with ONE entry for EVERY titled section above: {"clause_title":exact heading,"plain_english":1-2 sentences on what it means,"is_standard":true only if narrowly drafted with no obvious one-sided burden in its own text, else false,"legal_summary":1 sentence on what the clause itself says it does,"key_terms":up to 5 terms actually in the text}.
- "key_dates": array of dates/deadlines in these sections. Each: {"label":short name,"date":"YYYY-MM-DD" if absolute else plain English like "90 days written notice","type":"absolute"|"relative","category":"expiry"|"renewal"|"payment"|"notice"|"milestone"|"other","evidence_ids":["E12"]}. If none, [].

Respond ONLY with the JSON object. No markdown, no explanation, no quotes.

SECTIONS:
${sections}
`;
}

async function analyzeGroupOnce(group: MapGroup, provider: AnalysisProvider): Promise<MapResult> {
  const evidence = buildEvidence(group);
  const text = await generateAnalysisText(groupPrompt(group), {
    json: true,
    // Evidence IDs instead of quotes: output is far smaller, so a
    // 1600 cap no longer truncates JSON on dense groups.
    maxTokens: 1600,
    provider,
  });
  const parsed = parseLlmJson<any>(text);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Group analysis returned no JSON object (possible truncation)');
  }
  const verified = verifyGroupFindings(parsed, group, evidence);
  if (verified.dropped > 0) {
    console.log(`[Analysis] Group ${group.index}: dropped ${verified.dropped} unverifiable findings`);
  }
  return {
    group_index: group.index,
    chunk_ids: group.chunkIds,
    summary_points: verified.summary_points,
    risks: verified.risks,
    clauses: verified.clauses,
    key_dates: verified.key_dates,
  };
}

/**
 * One map call per chunk group. On parse/truncation failure the
 * group is SPLIT in half and each half analyzed — never an
 * identical retry of a deterministically-too-large call (the old
 * behaviour that failed the same 6-7 groups on every run).
 */
export async function analyzeGroup(
  group: MapGroup,
  provider: AnalysisProvider = group.index % 2 === 0 ? 'gemini' : 'groq',
): Promise<MapResult> {
  try {
    return await analyzeGroupOnce(group, provider);
  } catch (err: any) {
    const isParse = /no JSON|truncat|unexpected|parse/i.test(String(err?.message || err));
    if (!isParse || group.units.length < 2) throw err;
    const mid = Math.ceil(group.units.length / 2);
    const halves: MapGroup[] = [group.units.slice(0, mid), group.units.slice(mid)].map((units) => ({
      index: group.index,
      units,
      chunkIds: [...new Set(units.map((u) => u.chunkId))],
      chars: units.reduce((n, u) => n + u.text.length, 0),
    }));
    console.log(`[Analysis] Group ${group.index} split after parse failure (${group.units.length} units -> 2 halves)`);
    const [a, b] = await Promise.all([
      analyzeGroup(halves[0], provider),
      analyzeGroup(halves[1], provider === 'gemini' ? 'groq' : 'gemini'),
    ]);
    return {
      group_index: group.index,
      chunk_ids: group.chunkIds,
      summary_points: [...a.summary_points, ...b.summary_points].slice(0, 4),
      risks: [...a.risks, ...b.risks],
      clauses: [...a.clauses, ...b.clauses],
      key_dates: [...a.key_dates, ...b.key_dates],
    };
  }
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
  const text = await generateAnalysisText(prompt, { maxTokens: 400, provider: 'gemini' });
  const summary = text.replace(/\s+/g, ' ').trim();
  if (summary.length < 40) throw new Error('Reduce summary too short');
  return summary;
}
