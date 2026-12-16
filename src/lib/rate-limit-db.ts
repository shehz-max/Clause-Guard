import { checkRateLimit } from './rate-limit.ts';

/**
 * Durable per-user rate limiting.
 *
 * The in-memory limiter is per-instance and IP-keyed: cold starts
 * reset it and shared IPs collide. This counts in Postgres via the
 * check_rate_limit RPC (migration 013): one atomic
 * insert-or-increment per (user, bucket, fixed window), so the
 * limit holds across instances and follows the account, not the IP.
 *
 * Until migration 013 is applied the RPC does not exist; we then
 * fall back to the in-memory limiter keyed by USER (still better
 * than IP-only) and log once, so behaviour degrades honestly
 * instead of failing open or closed.
 */
export interface UserRateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
  durable: boolean;
}

let warnedMissingRpc = false;

export async function checkUserRateLimit(
  supabaseAdmin: any,
  userId: string,
  bucket: string,
  limit: number,
  windowSeconds: number,
): Promise<UserRateLimitResult> {
  try {
    const { data, error } = await supabaseAdmin.rpc('check_rate_limit', {
      p_user_id: userId,
      p_bucket: bucket,
      p_limit: limit,
      p_window_seconds: windowSeconds,
    });
    if (error) throw error;
    const row = Array.isArray(data) ? data[0] : data;
    if (row && typeof row.allowed === 'boolean') {
      return {
        allowed: row.allowed,
        retryAfterSeconds: Math.max(1, Number(row.retry_after_seconds) || windowSeconds),
        durable: true,
      };
    }
    throw new Error('check_rate_limit returned an unexpected shape');
  } catch (err: any) {
    if (!warnedMissingRpc) {
      warnedMissingRpc = true;
      console.error(
        '[rate-limit] Durable check_rate_limit RPC unavailable, falling back to in-memory per-user limit. Apply migration 013:',
        err?.message || err,
      );
    }
    const { allowed, resetIn } = checkRateLimit(`user:${userId}:${bucket}`, {
      windowMs: windowSeconds * 1000,
      maxRequests: limit,
    });
    return { allowed, retryAfterSeconds: Math.max(1, Math.ceil(resetIn / 1000)), durable: false };
  }
}

/** Per-user quotas (in addition to the per-IP in-memory limits). */
export const USER_RATE_LIMITS = {
  uploadPerMinute: { bucket: 'upload', limit: 10, windowSeconds: 60 },
  uploadPerDay: { bucket: 'upload_day', limit: 50, windowSeconds: 86400 },
  chatPerMinute: { bucket: 'chat', limit: 30, windowSeconds: 60 },
  chatPerDay: { bucket: 'chat_day', limit: 300, windowSeconds: 86400 },
  analyzePerMinute: { bucket: 'analyze', limit: 5, windowSeconds: 60 },
} as const;
