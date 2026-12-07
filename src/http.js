'use strict';

class HttpError extends Error {
  constructor(status, body, retryAfterMs) {
    super(`HTTP ${status}${body ? `: ${String(body).replace(/\s+/g, ' ').slice(0, 300)}` : ''}`);
    this.name = 'HttpError';
    this.status = status;
    this.body = body;
    this.retryAfterMs = retryAfterMs;
  }
}

/** The model declined to translate (safety filter / refusal). Retrying the same provider will not help. */
class RefusalError extends Error {
  constructor(msg) { super(msg || 'The model refused this content'); this.name = 'RefusalError'; }
}

/** Output hit the token limit: the batch must be split. */
class TruncatedError extends Error {
  constructor() { super('Response was cut off by the output token limit'); this.name = 'TruncatedError'; }
}

function parseRetryAfter(v) {
  if (!v) return undefined;
  const s = Number(v);
  if (Number.isFinite(s)) return Math.max(0, s * 1000);
  const d = Date.parse(v);
  return Number.isNaN(d) ? undefined : Math.max(0, d - Date.now());
}

async function fetchJSON(url, {method = 'POST', headers = {}, body, timeout = 180000, signal} = {}) {
  const signals = [AbortSignal.timeout(timeout)];
  if (signal) signals.push(signal);
  let res;
  try {
    res = await fetch(url, {
      method,
      headers,
      body: body === undefined || typeof body === 'string' ? body : JSON.stringify(body),
      signal: AbortSignal.any(signals),
    });
  } catch (err) {
    if (signal && signal.aborted) throw err;
    const e = new Error(err.name === 'TimeoutError' ? `Request timed out after ${timeout / 1000}s` : `Network error: ${err.cause?.code || err.message}`);
    e.network = true;
    throw e;
  }
  const text = await res.text();
  if (!res.ok) throw new HttpError(res.status, text, parseRetryAfter(res.headers.get('retry-after')));
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Invalid JSON from ${new URL(url).host}: ${text.slice(0, 200)}`);
  }
}

const RETRYABLE = new Set([408, 409, 425, 429, 500, 502, 503, 504, 520, 522, 524, 529]);
const sleep = (ms, signal) => new Promise((resolve, reject) => {
  const t = setTimeout(resolve, ms);
  signal?.addEventListener('abort', () => { clearTimeout(t); reject(signal.reason); }, {once: true});
});

function isRetryable(err) {
  if (err instanceof RefusalError || err instanceof TruncatedError) return false;
  if (err instanceof HttpError) return RETRYABLE.has(err.status);
  return Boolean(err.network);
}

async function withRetry(fn, {retries = 4, signal, onRetry} = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      if (signal?.aborted || attempt >= retries || !isRetryable(err)) throw err;
      const wait = Math.min(err.retryAfterMs ?? 1500 * 2 ** attempt, 90000) + Math.random() * 500;
      onRetry?.(err, attempt + 1, wait);
      await sleep(wait, signal);
    }
  }
}

/** Run worker over items with bounded concurrency, preserving nothing but completion. */
async function pool(items, concurrency, worker) {
  let next = 0;
  const run = async () => {
    while (next < items.length) {
      const i = next++;
      await worker(items[i], i);
    }
  };
  await Promise.all(Array.from({length: Math.max(1, Math.min(concurrency, items.length))}, run));
}

module.exports = {HttpError, RefusalError, TruncatedError, fetchJSON, withRetry, pool, sleep, isRetryable};
