/**
 * Staggered batch loader — runs async tasks in small waves with a delay
 * between waves to avoid triggering 429 rate limits when a page needs to
 * fetch many entities on mount.
 *
 * Returns results in the same shape as Promise.allSettled so it's a
 * drop-in replacement.
 */

const DEFAULT_WAVE_SIZE = 2;
const DEFAULT_WAVE_DELAY_MS = 150;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Run an array of async tasks in staggered waves.
 *
 * @param {Array<() => Promise>} tasks - each task is a zero-arg async function
 * @param {{ waveSize?: number, waveDelay?: number }} opts
 * @returns {Promise<Array<{status: 'fulfilled'|'rejected', value?: any, reason?: any}>>}
 */
export async function staggeredAllSettled(tasks, opts = {}) {
  const waveSize = opts.waveSize || DEFAULT_WAVE_SIZE;
  const waveDelay = opts.waveDelay ?? DEFAULT_WAVE_DELAY_MS;
  const results = [];
  for (let i = 0; i < tasks.length; i += waveSize) {
    if (i > 0 && waveDelay > 0) await sleep(waveDelay);
    const wave = tasks.slice(i, i + waveSize);
    const settled = await Promise.allSettled(wave.map((fn) => fn()));
    results.push(...settled);
  }
  return results;
}
/**
 * For a page's own query. Same as staggeredAllSettled, except that when EVERY task failed because the network is
 * down (or the device is offline) it throws instead of returning empty lists as if the data were really empty.
 * A thrown query keeps the last saved data on screen (react-query keeps `data` when a refetch fails), whereas an
 * "empty success" would replace the saved copy with nothing, in memory and on the device.
 * Real errors, and partial failures (some tasks worked), are returned as before.
 */
const NETWORK_FAILURE = /failed to fetch|load failed|networkerror|network request failed|network error|fetch failed|err_internet|aborted/i;

function isNetworkFailure(reason) {
  if (reason?.network) return true;
  const message = typeof reason === "string" ? reason : reason?.message;
  return typeof message === "string" && NETWORK_FAILURE.test(message);
}

// Offline or the request never reached the server.
export function isConnectionError(error) {
  return (typeof navigator !== "undefined" && navigator.onLine === false) || isNetworkFailure(error);
}

export async function staggeredAllSettledKeepCache(tasks, opts = {}) {
  const results = await staggeredAllSettled(tasks, opts);
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;
  if (results.length > 0 && results.every((r) => r.status === "rejected") && (offline || results.every((r) => isNetworkFailure(r.reason)))) {
    throw results[0].reason;
  }
  return results;
}
