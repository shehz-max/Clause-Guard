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
export function retryDelayMs(error: any, attempt: number): number {
  const msg = String(error?.message || error || '');
  const stated = msg.match(/try again in ([0-9.]+)s/i) || msg.match(/retry[- ]?after[^0-9]*([0-9.]+)/i);
  if (stated) return Math.min(Math.ceil(parseFloat(stated[1]) * 1000) + 500, 45000);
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

export function withTimeout<T>(run: () => Promise<T>, ms: number, name: string): Promise<T> {
  return Promise.race([
    run(),
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`Step ${name} timed out after ${ms}ms`)), ms),
    ),
  ]);
}

/**
 * Run one analysis step inside the budget. Returns the fallback and
 * records the failure instead of throwing, so later steps and the
 * final save still happen.
 */
export async function runBudgetedStep<T>(
  name: string,
  run: () => Promise<T>,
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
  for (let attempt = 0; attempt <= 1; attempt++) {
    try {
      const result = await withTimeout(run, budget.stepTimeoutMs, name);
      console.log(`[Analysis] Step ${name} ok in ${now() - started}ms (attempt ${attempt + 1})`);
      return result;
    } catch (err: any) {
      const wait = retryDelayMs(err, attempt);
      const canRetry =
        attempt === 0 && wait <= budget.maxRetryWaitMs && now() + wait < budget.startDeadline;
      console.error(
        `[Analysis] Step ${name} failed attempt ${attempt + 1} after ${now() - started}ms: ${err?.message || err}${canRetry ? `; retrying in ${wait}ms` : '; giving up'}`,
      );
      if (!canRetry) break;
      await sleep(wait);
    }
  }
  failedSteps.push(name);
  return fallback;
}
