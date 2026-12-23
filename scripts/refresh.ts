// Rebuild the snapshot in public/data. Usage: npm run refresh [-- macro|companies|universe|missing] [TICKER ...]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fetchMacro } from '../server/connectors/macro.ts';
import { fetchCompany, fetchUniverse } from '../server/connectors/companies.ts';
import { pool } from '../server/connectors/http.ts';
import { industryOf, TRACKED } from '../shared/tickers.ts';
import type { Company } from '../shared/types.ts';

const dir = new URL('../public/data/', import.meta.url);
const read = (f: string) => (existsSync(new URL(f, dir)) ? JSON.parse(readFileSync(new URL(f, dir), 'utf8')) : undefined);
const write = (f: string, x: unknown) => writeFileSync(new URL(f, dir), JSON.stringify(x));
const [what = 'all', ...tickers] = process.argv.slice(2);
const t0 = Date.now();

const macro = async () => { const r = await fetchMacro(read('macro.json')); write('macro.json', r.data); console.log('macro', Object.keys(r.data.series).length, 'series', r.errors); };
const universe = async () => { const u = await fetchUniverse(); write('universe.json', { generated: new Date().toISOString(), rows: u }); console.log('universe', u.length); };
const companies = async () => {
  const old: Company[] = read('companies.json')?.companies ?? [];
  const map = new Map(old.map(c => [c.id, c]));
  const list = tickers.length ? tickers : Object.values(TRACKED).flat();
  const fails: string[] = [];
  await pool(list, 3, async t => {
    try { const c = await fetchCompany(t, industryOf(t)); map.set(t, c); console.log(t, c.annual.length, 'years', c.quarterly.length, 'quarters'); }
    catch (e) { fails.push(`${t}: ${(e as Error).message}`); }
  });
  const order = Object.values(TRACKED).flat();
  write('companies.json', { generated: new Date().toISOString(), companies: [...map.values()].filter(c => order.includes(c.id)).sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)) });
  console.log('companies', map.size, 'failed', fails);
};
const need = (k: string) => what === 'all' || what === k || (what === 'missing' && !read(`${k}.json`));
if (what === 'missing' && !['macro', 'universe', 'companies'].some(need)) process.exit(0);
await Promise.all([need('macro') ? macro() : 0, need('universe') ? universe() : 0, need('companies') ? companies() : 0]);
console.log(`done in ${Math.round((Date.now() - t0) / 1000)}s`);
