// Live data with a cache on disk. The shipped snapshot is the floor: a failed refresh never removes what is held.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Company, MacroData, UniverseRow } from '../shared/types.ts';
import { industryOf, TRACKED } from '../shared/tickers.ts';
import { pool } from './connectors/http.ts';
import { fetchCompany, fetchUniverse } from './connectors/companies.ts';
import { fetchMacro } from './connectors/macro.ts';

const root = join(import.meta.dirname, '..'), cache = join(process.env.DATA_DIR ?? join(root, 'data-store'), 'live');
mkdirSync(cache, { recursive: true });
const load = <T>(f: string): T | null => { for (const p of [join(cache, f), join(root, 'public/data', f), join(root, 'dist/data', f)]) if (existsSync(p)) try { return JSON.parse(readFileSync(p, 'utf8')) as T; } catch { /* unreadable cache: fall through to the snapshot */ } return null; };
const save = (f: string, x: unknown) => writeFileSync(join(cache, f), JSON.stringify(x));

export type CompanyFile = { generated: string; companies: Company[] };
export const data = {
  macro: load<MacroData>('macro.json') ?? { generated: '', series: {} },
  companies: load<CompanyFile>('companies.json') ?? { generated: '', companies: [] },
  universe: load<{ generated: string; rows: UniverseRow[] }>('universe.json') ?? { generated: '', rows: [] },
};
const running = new Map<string, Promise<unknown>>();
/** Collapse simultaneous requests for the same thing into one upstream call. */
const once = <T>(k: string, f: () => Promise<T>): Promise<T> => { const r = running.get(k) as Promise<T> | undefined; if (r) return r; const p = f().finally(() => running.delete(k)); running.set(k, p); return p; };

export const status = { macroRunning: () => running.has('macro'), macroErrors: [] as string[] };
export const refreshMacro = () => once('macro', async () => { const r = await fetchMacro(data.macro); data.macro = r.data; status.macroErrors = r.errors; save('macro.json', r.data); return r; });
export const refreshUniverse = () => once('universe', async () => { data.universe = { generated: new Date().toISOString(), rows: await fetchUniverse() }; save('universe.json', data.universe); return data.universe; });
/** Company figures belong to a commercial provider and are not shipped with the code, so a new install fetches its own copy. */
export async function firstRun(): Promise<string[]> {
  const failed: string[] = [], jobs: Promise<unknown>[] = [];
  if (!data.universe.rows.length) jobs.push(refreshUniverse().catch(e => { failed.push(`company list: ${e.message}`); }));
  const have = new Set(data.companies.companies.map(c => c.id)), list = have.size ? [] : Object.values(TRACKED).flat();
  jobs.push(pool(list, 3, t => refreshCompany(t).catch(e => { failed.push(`${t}: ${e.message}`); })));
  await Promise.all(jobs);
  if (list.length) { const order = Object.values(TRACKED).flat(); data.companies.generated = new Date().toISOString(); data.companies.companies.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)); save('companies.json', data.companies); }
  return failed;
}
export const refreshCompany = (t: string, industry?: Company['industry']) => once(`c:${t}`, async () => {
  const c = await fetchCompany(t, industry ?? data.companies.companies.find(x => x.id === t)?.industry ?? industryOf(t));
  // Only companies on the shipped list live in the shared file; others are stored in the user's workspace.
  if (industryOf(t)) { const i = data.companies.companies.findIndex(x => x.id === t); if (i >= 0) data.companies.companies[i] = c; else data.companies.companies.push(c); save('companies.json', data.companies); }
  return c;
});
