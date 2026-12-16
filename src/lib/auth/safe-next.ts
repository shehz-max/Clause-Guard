/**
 * Post-auth redirect target validation.
 *
 * Brutal test: `/\evil.com` passed the old startsWith('/') check,
 * and the WHATWG URL parser treats backslash as slash for special
 * schemes, turning it into `//evil.com` — an open redirect on the
 * auth callback. Defence: reject backslashes/control chars outright,
 * then resolve against a dummy origin and require the result to
 * stay on that origin, returning only path+query+hash.
 */
const DUMMY_ORIGIN = 'https://clauseguard.invalid';

export function safeNext(next: string | null | undefined): string {
  if (!next || typeof next !== 'string') return '/dashboard';
  if (!next.startsWith('/') || next.startsWith('//')) return '/dashboard';
  if (/[\\\u0000-\u0020\u007f]/.test(next)) return '/dashboard';
  try {
    const url = new URL(next, DUMMY_ORIGIN);
    if (url.origin !== DUMMY_ORIGIN) return '/dashboard';
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return '/dashboard';
  }
}
