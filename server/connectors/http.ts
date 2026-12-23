export class SourceError extends Error {
  status: number;
  constructor(message: string, status = 502) { super(message); this.status = status; }
}

const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

/** GET JSON with a timeout and patient retries on 429/5xx. */
export async function getJson<T = any>(url: string, headers: Record<string, string> = {}, tries = 3): Promise<T> {
  const host = new URL(url).host;
  for (let i = 0; ; i++) {
    let res: Response;
    try {
      res = await fetch(url, { headers: { accept: 'application/json', 'user-agent': 'market-intel-malaysia/1.0', ...headers }, signal: AbortSignal.timeout(25_000) });
    } catch (e) {
      if (i + 1 < tries) { await wait(800 * (i + 1)); continue; }
      throw new SourceError(`${host} could not be reached (${(e as Error).message})`);
    }
    if (res.ok) return res.json() as Promise<T>;
    if ((res.status === 429 || res.status >= 500) && i + 1 < tries) {
      await res.body?.cancel();
      await wait((Number(res.headers.get('retry-after')) || (res.status === 429 ? 15 : 2) * (i + 1)) * 1000);
      continue;
    }
    throw new SourceError(`${host} answered ${res.status}`, res.status === 404 ? 404 : 502);
  }
}

export async function pool<T, R>(items: T[], size: number, fn: (x: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let n = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (n < items.length) { const i = n++; out[i] = await fn(items[i], i); }
  }));
  return out;
}

export const today = () => new Date().toISOString().slice(0, 10);
