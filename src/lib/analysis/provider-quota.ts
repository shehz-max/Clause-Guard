import { isDailyQuotaError, isRateLimitError, providerErrorText } from '../prompt-guard.ts';
import { retryDelayMs } from './retry.ts';

/**
 * Per-provider quota classification + rate-limit wall decision
 * (4-groups-fail fix, 16 Dec 2026).
 *
 * The old pipeline treated ANY daily-quota evidence in a combined
 * provider error as a wall and degraded every remaining group
 * instantly — even when only one provider was daily-dead and the
 * other had merely hit a minute window (daily+minute). It also
 * counted the synthetic in-process Groq TPM-bucket 429 (no provider
 * request was ever made) toward the wall, and incremented the wall
 * counter on slices that had made progress. Six scattered slices
 * therefore degraded the same 4 groups on every retry.
 *
 * Rules now, decided here as pure logic so they are unit-testable:
 * - Degrade remaining groups only when BOTH providers are
 *   daily-dead (accumulated across slices, expiring after 12h so a
 *   resumed run next day is not trapped by yesterday's quota), or
 *   after MAX consecutive ZERO-PROGRESS rate-limit slices.
 * - A slice that completed a group or persisted a new Groq
 *   subgroup resets the counter; it never increments it.
 * - Synthetic bucket 429s never increment the counter.
 * - daily+minute requeues on the minute window and the pipeline
 *   routes remaining groups to the healthy (non-daily) provider.
 */

export type QuotaProvider = 'gemini' | 'groq';
export const QUOTA_PROVIDERS: QuotaProvider[] = ['gemini', 'groq'];

/** Daily-dead marks expire: quotas reset daily, and a run resumed
 *  the next day must be allowed to rediscover a recovered provider
 *  instead of degrading on stale evidence. */
export const DAILY_DEAD_TTL_MS = 12 * 60 * 60 * 1000;

export interface ProviderErrorInfo {
  rate_limited: boolean;
  daily: boolean;
  /** In-process Groq TPM bucket refusal; no provider call was made. */
  synthetic_bucket: boolean;
  retry_after_ms?: number;
}

export type ProviderErrors = Partial<Record<QuotaProvider, ProviderErrorInfo>>;

/** Marker text of the synthetic bucket error thrown in groq.ts
 *  (withGroqFastBudget). That module is outside this fix's scope,
 *  so the marker is matched here and pinned by a test. */
export const SYNTHETIC_BUCKET_MARKER = 'Groq TPM budget full';

export function isSyntheticBucketError(err: unknown): boolean {
  return providerErrorText(err).includes(SYNTHETIC_BUCKET_MARKER);
}

/** True only when the error is purely the synthetic bucket refusal:
 *  a combined daily+synthetic error still carries real daily
 *  evidence and must not be waved through as synthetic. */
export function isSyntheticBucketOnly(err: unknown): boolean {
  return isSyntheticBucketError(err) && !isDailyQuotaError(err);
}

export function classifyProviderError(err: unknown): ProviderErrorInfo {
  const rateLimited = isRateLimitError(err);
  return {
    rate_limited: rateLimited,
    daily: rateLimited && isDailyQuotaError(err),
    synthetic_bucket: isSyntheticBucketError(err),
    ...(rateLimited ? { retry_after_ms: retryDelayMs(err as any, 0) } : {}),
  };
}

/** Attach structured per-provider evidence onto an error so the
 *  pipeline never has to guess which provider said what from a
 *  combined message string. An existing entry for the provider is
 *  kept as-is: re-classifying a combined message would attribute
 *  the OTHER provider's daily evidence to this one. */
export function attachProviderError<T>(err: T, provider: QuotaProvider, info?: ProviderErrorInfo): T {
  if (!err || typeof err !== 'object') return err;
  const target = err as any;
  const existing: ProviderErrors = { ...(target.providerErrors || {}) };
  if (!existing[provider]) existing[provider] = info || classifyProviderError(err);
  target.providerErrors = existing;
  return err;
}

export function mergeProviderErrors(err: unknown): ProviderErrors {
  const merged: ProviderErrors = {};
  const visit = (value: unknown, depth: number) => {
    if (!value || typeof value !== 'object' || depth > 3) return;
    const obj = value as any;
    const own = obj.providerErrors as ProviderErrors | undefined;
    if (own) {
      for (const provider of QUOTA_PROVIDERS) {
        const info = own[provider];
        if (!info) continue;
        const prior = merged[provider];
        // Daily evidence for a provider is never erased by a later
        // minute-window error from the same provider.
        if (!prior || (info.daily && !prior.daily)) merged[provider] = info;
      }
    }
    visit(obj.cause, depth + 1);
    visit(obj.fallbackCause, depth + 1);
  };
  visit(err, 0);
  return merged;
}

export function dailyDeadProvidersOf(err: unknown): QuotaProvider[] {
  const errors = mergeProviderErrors(err);
  return QUOTA_PROVIDERS.filter((p) => errors[p]?.daily);
}

/** Persisted daily-dead marks: provider -> epoch ms first seen. */
export type DailyDeadMarks = Partial<Record<QuotaProvider, number>>;

export function activeDailyDeadProviders(
  marks: DailyDeadMarks | undefined,
  now: number = Date.now(),
): QuotaProvider[] {
  if (!marks) return [];
  return QUOTA_PROVIDERS.filter(
    (p) => typeof marks[p] === 'number' && now - (marks[p] as number) < DAILY_DEAD_TTL_MS,
  );
}

export interface RateLimitWallInput {
  errors: unknown[];
  /** Daily-dead marks carried from earlier slices (already cleared
   *  for any provider that just succeeded). */
  priorDailyDead?: DailyDeadMarks;
  /** This slice completed a group or persisted a new subgroup. */
  waveProgress: boolean;
  /** state.rate_limit_slices: consecutive zero-progress slices. */
  priorSlices: number;
  maxSlices: number;
  now?: number;
}

export interface RateLimitWallDecision {
  /** Degrade every remaining group to extractive now. */
  degrade: boolean;
  degradeReason: 'both_providers_daily' | 'zero_progress_wall' | null;
  /** New value for state.rate_limit_slices. */
  nextSlices: number;
  /** Updated daily-dead marks to persist in state. */
  dailyDead: DailyDeadMarks;
  dailyDeadProviders: QuotaProvider[];
  bothProvidersDaily: boolean;
  syntheticOnly: boolean;
  /** Backoff before the next slice (minute window of the healthy
   *  provider, never the daily provider's long wait). */
  waitMs: number;
}

const MIN_WAIT_MS = 15000;
const MAX_WAIT_MS = 120000;

export function rateLimitWallDecision(input: RateLimitWallInput): RateLimitWallDecision {
  const now = input.now ?? Date.now();
  const dailyDead: DailyDeadMarks = {};
  for (const provider of activeDailyDeadProviders(input.priorDailyDead, now)) {
    dailyDead[provider] = (input.priorDailyDead as DailyDeadMarks)[provider];
  }

  const minuteWaits: number[] = [];
  for (const err of input.errors) {
    const perProvider = mergeProviderErrors(err);
    let structured = false;
    for (const provider of QUOTA_PROVIDERS) {
      const info = perProvider[provider];
      if (!info) continue;
      structured = true;
      if (info.daily && dailyDead[provider] === undefined) dailyDead[provider] = now;
      if (info.rate_limited && !info.daily && info.retry_after_ms) {
        minuteWaits.push(info.retry_after_ms);
      }
    }
    if (!structured && isRateLimitError(err) && !isDailyQuotaError(err)) {
      // Unstructured minute-window error (no provider attribution):
      // it can set the backoff, but daily evidence without a named
      // provider can never prove BOTH providers are daily-dead.
      minuteWaits.push(retryDelayMs(err as any, 0));
    }
  }

  const dailyDeadProviders = QUOTA_PROVIDERS.filter((p) => dailyDead[p] !== undefined);
  const bothProvidersDaily = dailyDeadProviders.length === QUOTA_PROVIDERS.length;
  const syntheticOnly = input.errors.length > 0 && input.errors.every(isSyntheticBucketOnly);

  // Counter semantics: consecutive ZERO-PROGRESS rate-limit slices.
  // Progress resets it; synthetic bucket refusals leave it alone;
  // only a real zero-progress slice increments it.
  const nextSlices = input.waveProgress
    ? 0
    : syntheticOnly
      ? input.priorSlices
      : input.priorSlices + 1;

  const degrade = bothProvidersDaily || nextSlices >= input.maxSlices;
  const waitMs = Math.min(
    Math.max(MIN_WAIT_MS, ...(minuteWaits.length ? minuteWaits : [MIN_WAIT_MS])),
    MAX_WAIT_MS,
  );

  return {
    degrade,
    degradeReason: bothProvidersDaily
      ? 'both_providers_daily'
      : degrade
        ? 'zero_progress_wall'
        : null,
    nextSlices,
    dailyDead,
    dailyDeadProviders,
    bothProvidersDaily,
    syntheticOnly,
    waitMs,
  };
}

/** Provider to route a group to given daily-dead marks: the
 *  preferred provider unless it is daily-dead and the other is not. */
export function routeProvider(
  preferred: QuotaProvider,
  marks: DailyDeadMarks | undefined,
  now: number = Date.now(),
): QuotaProvider {
  const dead = activeDailyDeadProviders(marks, now);
  if (!dead.includes(preferred)) return preferred;
  const other = QUOTA_PROVIDERS.find((p) => p !== preferred) as QuotaProvider;
  return dead.includes(other) ? preferred : other;
}
