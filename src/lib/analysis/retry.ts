// The analysis pipeline runs inside a 60s serverless function window
// (upload embeddings already consumed part of it). Long provider
// backoffs (4s+12s per failing step, 5 steps) blew that window: the
// function was killed before the partial result could be saved, so
// the document stayed in error/processing even though indexing and
// Ask worked. Every step is therefore deadline-aware: one short
// retry only when the budget allows, a hard per-step timeout, and
// steps are skipped (recorded in failed_steps) once the deadline
// for starting new work passes. Partial success is saved, never
// thrown away.
import { isRateLimitError, timeoutSignal } from '../prompt-guard.ts';

export { isRateLimitError };

export function retryDelayMs(error: any, attempt: number): number {
  const msg = String(error?.message || error || '');
  // Groq states daily/minute waits as "try again in 6m50.832s";
  // Gemini states retryDelay / "retry in 34.07s". Parsing only a
  // bare seconds value discarded the real wait and requeued into
  // the same quota window.
  const compound = msg.match(/try again in (?:([0-9.]+)h)?\s*(?:([0-9.]+)m)?\s*([0-9.]+)s/i);
  if (compound) {
    const ms = ((parseFloat(compound[1] || '0') * 3600)
      + (parseFloat(compound[2] || '0') * 60)
      + parseFloat(compound[3])) * 1000;
    return Math.min(Math.ceil(ms) + 500, 600000);
  }
  const stated = msg.match(/retryDelay["']?\s*[:=]\s*["']?([0-9.]+)s/i)
    || msg.match(/retry in ([0-9.]+)s/i)
    || msg.match(/retry[- ]?after[^0-9]*([0-9.]+)/i);
  if (stated) return Math.min(Math.ceil(parseFloat(stated[1]) * 1000) + 500, 600000);
  return [4000, 12000, 25000][Math.min(attempt, 2)];
}

export interface StepBudget {
  /** epoch ms after which no new step may start */
  startDeadline: number;
  /** hard cap for a single step attempt */
  stepTimeoutMs: number;
  /** longest retry wait we will actually sleep inside the window */
  maxRetryWaitMs: number;
}

export function makeBudget(deadlineMs: number): StepBudget {
  return {
    // Reserve ~8s to save the analysis row + status update.
    startDeadline: deadlineMs - 8000,
    stepTimeoutMs: 14000,
    maxRetryWaitMs: 3000,
  };
}

/**
 * Run with a REAL abort timeout. The old Promise.race rejected the
 * wrapper but left the provider call running and burning quota.
 * `run` receives an AbortSignal it must pass to the provider call
 * (generateText abortSignal / Gemini requestOptions.signal);
 * callers that ignore the signal still get the race rejection,
 * but every in-scope caller now threads it through.
 */
export async function withTimeout<T>(
  run: (signal: AbortSignal) => Promise<T>,
  ms: number,
  name: string,
  parentSignal?: AbortSignal,
): Promise<T> {
  const { signal, clear } = timeoutSignal(ms, parentSignal);
  try {
    return await Promise.race([
      run(signal),
      new Promise<T>((_, reject) => {
        signal.addEventListener('abort', () => reject(new Error(`Step ${name} timed out after ${ms}ms`)), { once: true });
      }),
    ]);
  } finally {
    clear();
  }
}

/**
 * Run one analysis step inside the budget. Returns the fallback and
 * records the failure instead of throwing, so later steps and the
 * final save still happen.
 */
export async function runBudgetedStep<T>(
  name: string,
  run: (signal: AbortSignal) => Promise<T>,
  fallback: T,
  budget: StepBudget,
  failedSteps: string[],
  now: () => number = Date.now,
  sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
): Promise<T> {
  if (now() > budget.startDeadline) {
    console.error(`[Analysis] Step ${name} skipped: time budget exhausted`);
    failedSteps.push(name);
    return fallback;
  }
  const started = now();
  // A 429 is a provider minute-window, not a failed attempt: it
  // does not consume the step's retry (brutal-test fix — three
  // 429s used to permanently fail a group). 429 retries are capped
  // separately so a hard quota wall still terminates.
  let attempt = 0;
  let rateLimitRetries = 0;
  for (;;) {
    try {
      const result = await withTimeout(run, budget.stepTimeoutMs, name);
      console.log(`[Analysis] Step ${name} ok in ${now() - started}ms (attempt ${attempt + 1})`);
      return result;
    } catch (err: any) {
      const rateLimited = isRateLimitError(err);
      const wait = retryDelayMs(err, attempt);
      const canRetry = wait <= budget.maxRetryWaitMs
        && now() + wait < budget.startDeadline
        && (rateLimited ? rateLimitRetries < 3 : attempt === 0);
      console.error(
        `[Analysis] Step ${name} failed attempt ${attempt + 1}${rateLimited ? ' (rate limited, not counted)' : ''} after ${now() - started}ms: ${err?.message || err}${canRetry ? `; retrying in ${wait}ms` : '; giving up'}`,
      );
      if (!canRetry) break;
      if (rateLimited) rateLimitRetries++;
      else attempt++;
      await sleep(wait);
    }
  }
  failedSteps.push(name);
  return fallback;
}
