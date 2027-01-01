/** BR-39: wait 30 s after the first failure, then 2 minutes, then every 10 minutes. */
const RETRY_DELAYS_MS = [30_000, 120_000, 600_000];

/** How long to wait before the next try, after this many failures in a row (1 or more). */
export function retryDelayMs(failuresInARow: number): number {
  const index = Math.min(Math.max(failuresInARow, 1), RETRY_DELAYS_MS.length) - 1;
  return RETRY_DELAYS_MS.at(index) ?? RETRY_DELAYS_MS[RETRY_DELAYS_MS.length - 1];
}
