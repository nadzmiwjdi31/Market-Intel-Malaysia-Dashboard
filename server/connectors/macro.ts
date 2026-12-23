// Official statistics: BNM, DOSM (via data.gov.my) and the World Bank. All three are open APIs without keys.
import type { MacroData, Series } from '../../shared/types.ts';
import { getJson, today } from './http.ts';

const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
const dosmPage = (id: string) => `https://data.gov.my/data-catalogue/${id}`;

let lastDosm = 0;
/** data.gov.my allows about four unauthenticated requests a minute per dataset API; space the calls out. */
async function dosm(id: string, query: string) {
  const gap = 4200 - (Date.now() - lastDosm);
  if (gap > 0) await wait(gap);
  lastDosm = Date.now();
  return getJson<any[]>(`https://api.data.gov.my/data-catalogue/?id=${id}&sort=-date&${query}`);
}
const bnm = (path: string) => getJson<any>(`https://api.bnm.gov.my/public/${path}`, { accept: 'application/vnd.BNM.API.v1+json' });

const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
function pts(rows: any[], field: string, scale = 1): [string, number][] {
  return rows.filter(r => num(r[field]) !== null).map(r => [r.date as string, +(r[field] * scale).toFixed(4)] as [string, number]).sort((a, b) => a[0].localeCompare(b[0]));
}

type Job = () => Promise<Series[]>;
const D = (id: string, name: string) => ({ name: `Department of Statistics Malaysia: ${name}`, url: dosmPage(id), tier: 'primary' as const, retrieved: today() });

const jobs: Record<string, Job> = {
  cpi: async () => {
    const r = await dosm('cpi_headline_inflation', 'filter=overall@division&limit=72');
    return [{ id: 'cpi', name: 'Headline inflation', unit: '% YoY', freq: 'monthly', points: pts(r, 'inflation_yoy'), source: D('cpi_headline_inflation', 'Consumer Price Index') }];
  },
  gdp: async () => {
    const r = await dosm('gdp_qtr_real', 'filter=growth_yoy@series&limit=28');
    return [{ id: 'gdp', name: 'Real GDP growth', unit: '% YoY', freq: 'quarterly', points: pts(r, 'value'), source: D('gdp_qtr_real', 'Quarterly real GDP') }];
  },
  sectorGdp: async () => {
    const r = await dosm('gdp_qtr_real_supply', 'filter=growth_yoy@series&limit=196');
    const names: Record<string, string> = { p1: 'Agriculture', p2: 'Mining & quarrying', p3: 'Manufacturing', p4: 'Construction', p5: 'Services' };
    return Object.entries(names).map(([k, n]) => ({ id: `gdp_${k}`, name: `${n} GDP growth`, unit: '% YoY', freq: 'quarterly' as const, points: pts(r.filter(x => x.sector === k), 'value'), source: D('gdp_qtr_real_supply', 'Quarterly real GDP by economic sector') }));
  },
  sectorSize: async () => {
    const r = await dosm('gdp_annual_nominal_supply', 'filter=abs@series&limit=77');
    const names: Record<string, string> = { p0: 'Total', p1: 'Agriculture', p2: 'Mining & quarrying', p3: 'Manufacturing', p4: 'Construction', p5: 'Services' };
    return Object.entries(names).map(([k, n]) => ({ id: `gdpn_${k}`, name: `${n} nominal GDP`, unit: 'RM bn', freq: 'annual' as const, points: pts(r.filter(x => x.sector === k), 'value', 0.001), source: D('gdp_annual_nominal_supply', 'Annual nominal GDP by economic sector') }));
  },
  trade: async () => {
    const r = await dosm('trade_headline', 'limit=150');
    const abs = r.filter(x => x.series === 'abs'), g = r.filter(x => x.series === 'growth_yoy');
    const s = D('trade_headline', 'Headline trade');
    return [
      { id: 'exports', name: 'Exports', unit: 'RM bn', freq: 'monthly', points: pts(abs, 'exports', 1e-9), source: s },
      { id: 'imports', name: 'Imports', unit: 'RM bn', freq: 'monthly', points: pts(abs, 'imports', 1e-9), source: s },
      { id: 'balance', name: 'Trade balance', unit: 'RM bn', freq: 'monthly', points: pts(abs, 'balance', 1e-9), source: s },
      { id: 'exports_yoy', name: 'Export growth', unit: '% YoY', freq: 'monthly', points: pts(g, 'exports'), source: s },
    ];
  },
  labour: async () => [{ id: 'unemployment', name: 'Unemployment rate', unit: '%', freq: 'monthly', points: pts(await dosm('lfs_month', 'limit=72'), 'u_rate'), source: D('lfs_month', 'Monthly labour force survey') }],
  ipi: async () => [{ id: 'ipi', name: 'Industrial production', unit: '% YoY', freq: 'monthly', points: pts(await dosm('ipi', 'filter=growth_yoy@series&limit=60'), 'index'), source: D('ipi', 'Industrial Production Index') }],
  ppi: async () => [{ id: 'ppi', name: 'Producer prices', unit: '% YoY', freq: 'monthly', points: pts(await dosm('ppi', 'filter=growth_yoy@series&limit=60'), 'index'), source: D('ppi', 'Producer Price Index') }],
  retail: async () => [{ id: 'retail', name: 'Wholesale & retail sales', unit: '% YoY', freq: 'monthly', points: pts(await dosm('iowrt', 'filter=growth_yoy@series&limit=60'), 'sales'), source: D('iowrt', 'Wholesale and retail trade'), note: 'Hard-data proxy for household demand; not a sentiment survey.' }],
  leading: async () => {
    const r = await dosm('economic_indicators', 'limit=60');
    return [{ id: 'leading', name: 'Leading economic index', unit: 'index', freq: 'monthly', points: pts(r, 'leading'), source: D('economic_indicators', 'Malaysian Economic Indicators') }];
  },
  fdi: async () => [{ id: 'fdi', name: 'Net FDI inflow', unit: 'RM bn', freq: 'quarterly', points: pts(await dosm('fdi_flows', 'limit=40'), 'net'), source: D('fdi_flows', 'Foreign direct investment flows'), note: 'Recent quarters are preliminary and are revised by DOSM.' }],
  arrivals: async () => [{ id: 'arrivals', name: 'Foreign visitor arrivals', unit: "'000", freq: 'monthly', points: pts(await dosm('arrivals', 'filter=ALL@country&limit=60'), 'arrivals', 0.001), source: D('arrivals', 'Monthly arrivals by nationality') }],
  fuel: async () => {
    const r = await dosm('fuelprice', 'filter=level@series_type&limit=104');
    return [
      { id: 'ron95', name: 'RON95 (unsubsidised)', unit: 'RM/litre', freq: 'weekly', points: pts(r, 'ron95'), source: { ...D('fuelprice', ''), name: 'Ministry of Finance: weekly fuel prices' } },
      { id: 'diesel', name: 'Diesel (Peninsular)', unit: 'RM/litre', freq: 'weekly', points: pts(r, 'diesel'), source: { ...D('fuelprice', ''), name: 'Ministry of Finance: weekly fuel prices' } },
    ];
  },
  fx: async () => {
    const r = await dosm('exchangerates_daily_1700', 'filter=middle@rate_type&limit=520');
    const s = { name: 'Bank Negara Malaysia: middle exchange rates (17:00 session)', url: dosmPage('exchangerates_daily_1700'), tier: 'primary' as const, retrieved: today() };
    return [['usd', 'US dollar'], ['sgd', 'Singapore dollar'], ['cny', 'Chinese yuan'], ['eur', 'Euro']].map(([k, n]) => ({ id: `fx_${k}`, name: `${n} in ringgit`, unit: `RM per ${k.toUpperCase()}`, freq: 'daily' as const, points: pts(r, k), source: s, note: 'A higher number means a weaker ringgit.' }));
  },
  opr: async () => {
    const y = new Date().getUTCFullYear();
    const years = await Promise.all(Array.from({ length: 7 }, (_, i) => bnm(`opr/year/${y - i}`).catch(() => null)));
    const rows = years.flatMap(r => (Array.isArray(r?.data) ? r.data : r?.data ? [r.data] : []));
    const latest = await bnm('opr');
    const map = new Map<string, number>(rows.map((r: any) => [r.date, r.new_opr_level]));
    map.set(latest.data.date, latest.data.new_opr_level);
    return [{ id: 'opr', name: 'Overnight Policy Rate', unit: '%', freq: 'event', points: [...map].sort((a, b) => a[0].localeCompare(b[0])), source: { name: 'Bank Negara Malaysia: OPR decisions', url: 'https://www.bnm.gov.my/monetary-stability/opr-decisions', tier: 'primary', retrieved: today() } }];
  },
  worldbank: async () => {
    const ind: [string, string, string, string, number][] = [
      ['wb_gdp', 'NY.GDP.MKTP.KD.ZG', 'Real GDP growth (annual)', '%', 1],
      ['wb_fdi', 'BX.KLT.DINV.CD.WD', 'FDI net inflows (annual)', 'US$ bn', 1e-9],
      ['wb_fdigdp', 'BX.KLT.DINV.WD.GD.ZS', 'FDI net inflows', '% of GDP', 1],
      ['wb_exports', 'NE.EXP.GNFS.ZS', 'Exports of goods and services', '% of GDP', 1],
      ['wb_gdpusd', 'NY.GDP.MKTP.CD', 'GDP at current prices', 'US$ bn', 1e-9],
    ];
    const y = new Date().getUTCFullYear();
    return Promise.all(ind.map(async ([id, code, name, unit, k]) => {
      const j = await getJson<any>(`https://api.worldbank.org/v2/country/MYS/indicator/${code}?format=json&date=${y - 11}:${y}&per_page=50`);
      const points = (j[1] as any[]).filter(r => r.value !== null).map(r => [`${r.date}-12-31`, +(r.value * k).toFixed(3)] as [string, number]).reverse();
      return { id, name, unit, freq: 'annual' as const, points, source: { name: 'World Bank: World Development Indicators', url: `https://data.worldbank.org/indicator/${code}?locations=MY`, date: j[0].lastupdated, tier: 'primary' as const, retrieved: today() } };
    }));
  },
};

/** Fetch every series. A failing source keeps its previous values, so one outage never blanks the desk. */
export async function fetchMacro(previous?: MacroData, only?: string[]): Promise<{ data: MacroData; errors: string[] }> {
  const series: Record<string, Series> = { ...previous?.series };
  const errors: string[] = [];
  for (const [k, job] of Object.entries(jobs)) {
    if (only && !only.includes(k)) continue;
    try { for (const s of await job()) if (s.points.length) series[s.id] = s; }
    catch (e) { errors.push(`${k}: ${(e as Error).message}`); }
  }
  return { data: { generated: new Date().toISOString(), series }, errors };
}
export const macroJobs = Object.keys(jobs);
