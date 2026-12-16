// Provider per-minute token limits are the binding constraint on long
// contracts: parallel steps burst past them and 1-2s retries land in
// the same window. Back off properly, honoring a provider-stated wait.
export function retryDelayMs(error: any, attempt: number): number {
  const msg = String(error?.message || error || '');
  const stated = msg.match(/try again in ([0-9.]+)s/i) || msg.match(/retry[- ]?after[^0-9]*([0-9.]+)/i);
  if (stated) return Math.min(Math.ceil(parseFloat(stated[1]) * 1000) + 500, 45000);
  return [4000, 12000, 25000][Math.min(attempt, 2)];
}

