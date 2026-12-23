// Company financials. S&P Global Market Intelligence data as displayed by StockAnalysis: a secondary source,
// always labelled as such in the interface. Figures should be confirmed against the filed accounts.
import type { Company, FeedItem, IndustryId, LineItem, Period, UniverseRow } from '../../shared/types.ts';
import { getJson, pool, SourceError, today } from './http.ts';

const BASE = 'https://stockanalysis.com';

/** The site serialises page data as a flat array of values that reference each other by index. */
export function unflatten(d: any[]): any {
  const cache = new Map<number, any>();
  const at = (i: number): any => {
    if (i < 0) return i === -3 ? NaN : i === -4 ? Infinity : i === -5 ? -Infinity : i === -6 ? -0 : undefined;
    if (cache.has(i)) return cache.get(i);
    const v = d[i];
    if (v === null || typeof v !== 'object') { cache.set(i, v); return v; }
    if (Array.isArray(v)) {
      if (typeof v[0] === 'string') { const r = v[0] === 'Date' ? v[1] : v[0] === 'Set' ? v.slice(1).map(at) : null; cache.set(i, r); return r; }
      const a: any[] = []; cache.set(i, a); for (const x of v) a.push(at(x)); return a;
    }
    const o: any = {}; cache.set(i, o); for (const k of Object.keys(v)) o[k] = at(v[k]); return o;
  };
  return at(0);
}

async function page(path: string, query = ''): Promise<any[]> {
  const j = await getJson<any>(`${BASE}/${path}__data.json${query}`);
  if (j.type === 'redirect' || !j.nodes) throw new SourceError('Ticker not found on Bursa Malaysia', 404);
  return j.nodes.map((n: any) => (n?.type === 'data' ? unflatten(n.data) : null));
}

const FIELDS: Record<LineItem, string[]> = {
  revenue: ['revenue', 'revenueBank'], grossProfit: ['gp'], operatingIncome: ['opinc'], ebitda: ['ebitda'],
  interestExpense: ['interestExpense'], pretax: ['pretax', 'ebtBank'], tax: ['taxexp'], minority: ['minorityInterest'],
  netIncome: ['netinccmn', 'netinc'], eps: ['epsdil'], dps: ['dps'], unusual: [],
  ocf: ['ncfo'], capex: ['capex'], fcf: ['fcf'], dividendsPaid: ['totalDividendPaidCF', 'commonDividendCF'],
  debtIssued: ['debtIssuedTotal'], debtRepaid: ['debtRepaidTotal'], changeWC: ['changeWorkingCapital'],
  cash: [], debt: ['debt'], shortDebt: [], equity: ['equity'], commonEquity: ['totalCommonEquity'], assets: ['assets'],
  currentAssets: ['assetsc'], currentLiabilities: ['currentLiabilities'], liabilities: ['liabilities', 'liabilitiesBank'],
  receivables: ['accountsReceivable'], inventory: ['inventory'], goodwill: ['goodwill'], shares: ['sharesOutTotalCommon'],
  netInterestIncome: ['netInterestIncomeBank'], nonInterestIncome: ['nonInterestIncomeBank'], loanLosses: ['loanLosses'],
  nonInterestExpense: ['nonInterestExpenseBank'], grossLoans: ['grossLoans'], loanAllowance: ['allowanceForLoanLosses'], deposits: ['totalDeposits'],
};
const SUFFIX = ['', 'Uti', 'Bank', 'Ins', 'Re', 'Cap', 'Fin'];
const UNUSUAL = ['impairmentGoodwill', 'gainInvestments', 'gainAssets', 'assetWritedown', 'mergerRestructure', 'legalSettlements', 'otherUnusual', 'insuranceSettlements'];
const ALIASES: Partial<Record<LineItem, RegExp>> = {
  grossProfit: /^Gross Profit$/i, operatingIncome: /^Operating Income$/i, interestExpense: /^Interest Expense$/i, pretax: /^Pretax Income$/i,
  receivables: /^Accounts Receivable$/i, inventory: /^Inventory$/i, currentAssets: /^Total Current Assets$/i, currentLiabilities: /^Total Current Liabilities$/i,
  liabilities: /^Total Liabilities$/i, capex: /^Capital Expenditures$/i, revenue: /^(Total )?Revenue$/i,
};

/** Merge the three statements into periods keyed by end date. */
export function toPeriods(statements: any[], kind: 'annual' | 'quarter'): { periods: Period[]; ttm: Period | null } {
  const byEnd = new Map<string, Period>();
  for (const st of statements) {
    const F = st?.financialData; if (!F?.datekey) continue;
    const titleId = new Map<string, string>((st.map ?? []).map((m: any) => [m.title, m.id]));
    const pick = (keys: string[], i: number): number | null => {
      for (const k of keys) for (const s of SUFFIX) { const x = F[k + s]?.[i]; if (typeof x === 'number' && Number.isFinite(x)) return x; }
      return null;
    };
    F.datekey.forEach((end: string, i: number) => {
      const y = F.fiscalYear[i], q = F.fiscalQuarter?.[i];
      const isTtm = end === 'TTM';
      if (kind === 'quarter' && isTtm) return;
      let p = byEnd.get(end);
      if (!p) {
        p = { label: isTtm ? `TTM to ${q} ${y}` : kind === 'annual' ? `FY${y}` : `${q} ${y}`, end, kind: isTtm ? 'ttm' : kind, audit: isTtm || kind === 'quarter' ? 'unaudited' : 'annual-accounts', v: {} };
        byEnd.set(end, p);
      }
      const set = (k: LineItem, x: number | null) => { if (x !== null && p!.v[k] == null) p!.v[k] = Math.abs(x) > 1000 ? Math.round(x) : +x.toFixed(5); };
      for (const k of Object.keys(FIELDS) as LineItem[]) {
        let x = pick(FIELDS[k], i);
        if (x === null && ALIASES[k]) for (const [t, id] of titleId) if (ALIASES[k]!.test(t)) { const c = F[id]?.[i]; if (typeof c === 'number') { x = c; break; } }
        set(k, x);
      }
      if (st.statement === 'income-statement') {
        const u = UNUSUAL.map(k => pick([k], i)).filter((x): x is number => x !== null);
        if (u.length) set('unusual', u.reduce((a, b) => a + b, 0));
      }
      if (st.statement === 'balance-sheet') {
        const c = pick(['cashneq'], i); if (c !== null) set('cash', c + (pick(['investmentsc'], i) ?? 0));
        const s = [pick(['shortTermDebt'], i), pick(['currentPortLongTermDebt', 'currentPortDebt'], i)].filter((x): x is number => x !== null);
        if (s.length) set('shortDebt', s.reduce((a, b) => a + b, 0));
      }
    });
  }
  const all = [...byEnd.values()];
  // Interest expense is reported as a negative line; store magnitudes so ratios read naturally.
  for (const p of all) for (const k of ['interestExpense', 'capex', 'dividendsPaid', 'debtRepaid', 'loanAllowance'] as LineItem[]) if (p.v[k] != null) p.v[k] = Math.abs(p.v[k]!);
  const ttm = all.find(p => p.kind === 'ttm') ?? null;
  return { periods: all.filter(p => p.kind !== 'ttm').sort((a, b) => b.end.localeCompare(a.end)), ttm };
}

const strip = (h?: string) => h?.replace(/<\/p>\s*<p>/g, '\n\n').replace(/<[^>]+>/g, '').trim();
const isoDate = (s?: string) => { const t = Date.parse((s ?? '').replace(/ E[SD]T$/, '').replace(/,? \d+:\d+ [AP]M$/, '') + ' UTC'); return Number.isNaN(t) ? '' : new Date(t).toISOString().slice(0, 10); };

/** Best guess from the provider's activity label, for companies outside the shipped list. The user can change it. */
export function guessIndustry(label = '', bank = false): IndustryId {
  const R: [IndustryId, RegExp][] = [['banking', /bank|insur|credit|securit(y|ies) (brok|dealer)|invest/i], ['technology', /semiconductor|electronic|computer|software|instrument|data process/i], ['healthcare', /hospital|medical|pharma|drug|health/i], ['property', /subdivid|real estate|land dev/i], ['construction', /construct|contractor/i], ['oilgas', /petrol|oil|gas field|drilling/i], ['utilities', /electric service|water supply|natural gas trans|cogeneration/i], ['telecom', /telephone|communicat|cable/i], ['automotive', /motor vehicle|automotive|passenger car/i], ['plantation', /agricultur|fats and oils|crop/i], ['tourism', /hotel|amusement|air transport|travel/i], ['logistics', /freight|trucking|warehous|water transport|shipping/i], ['consumer', /retail|food|beverage|store|apparel|restaurant|grocer/i]];
  return bank ? 'banking' : R.find(([, r]) => r.test(label))?.[0] ?? 'manufacturing';
}

export async function fetchCompany(ticker: string, industry?: IndustryId): Promise<Company> {
  const q = `quote/klse/${encodeURIComponent(ticker)}/`, fin = `${q}financials/`;
  const paths: [string, string][] = [
    [q, ''], [`${q}company/`, ''], [`${fin}income-statement/`, ''], [`${fin}balance-sheet/`, ''], [`${fin}cash-flow-statement/`, ''],
    [`${fin}income-statement/`, '?p=quarterly'], [`${fin}balance-sheet/`, '?p=quarterly'], [`${fin}cash-flow-statement/`, '?p=quarterly'],
    [`${q}dividend/`, ''], [`${q}history/`, ''], [fin, ''],
  ];
  const [ov, co, ia, ba, ca, iq, bq, cq, dv, hi, fo] = await pool(paths, 4, async ([p, s], i) => {
    try { return await page(p, s); } catch (e) { if (i === 0) throw e; return []; }
  });
  const info = ov[1]?.info, o = ov[2] ?? {}, c = co[2] ?? {};
  if (!info || info.exchange_code !== 'KLSE') throw new SourceError('Ticker not found on Bursa Malaysia', 404);
  const a = toPeriods([ia[2], ba[2], ca[2]], 'annual'), qt = toPeriods([iq[2], bq[2], cq[2]], 'quarter');
  const bank = a.periods.some(p => p.v.netInterestIncome != null && p.v.grossLoans != null);
  const hist = hi[2]?.data;
  const col = (k: string) => hist?.cols?.indexOf(k) ?? -1;
  const history: [string, number][] = hist?.v?.[col('t')] ? hist.v[col('t')].map((t: string, i: number) => [t, hist.v[col('c')][i]] as [string, number]).filter((x: any) => typeof x[1] === 'number').reverse() : [];
  const news: any[] = o.news?.data ?? [];
  const feed: FeedItem[] = news.map(n => ({
    title: String(n.title).replace(`${info.nameFull} `, ''), text: n.text, date: isoDate(n.time), type: n.source === 'Filings' ? 'Filing' : n.source === 'Transcripts' ? 'Call transcript summary' : 'News',
    url: n.url?.startsWith('http') ? n.url : n.url ? BASE + n.url : undefined, source: n.source === 'Filings' || n.source === 'Transcripts' ? 'StockAnalysis (S&P Global)' : n.source,
  })).filter(n => n.date);
  const segments = (fo[2]?.sections ?? []).filter((s: any) => s.kind === 'segments' && s.data?.fiscalYear).map((s: any) => ({
    title: s.title, periods: s.data.fiscalYear.map((y: string) => `FY${y}`),
    rows: s.rows.filter((r: any) => !r.isTotal && s.data[r.id]).map((r: any) => ({ name: r.title, values: s.data[r.id].map((x: any) => (typeof x === 'number' ? x : null)) })),
  }));
  return {
    id: ticker, ticker, name: info.nameFull ?? info.name, industry: industry ?? guessIndustry(c.profile?.industry?.value, bank), listed: true, bank, currency: info.curr?.financial ?? 'MYR',
    description: strip(c.description) ?? o.description, classification: c.profile?.industry?.value, founded: c.profile?.founded ?? null, employees: c.profile?.employees?.value ?? null,
    website: c.contact?.website, fiscalYear: c.details?.fiscalYear, isin: c.details?.isin,
    executives: (c.executives ?? []).map((e: any) => ({ name: e.Name, title: e.Title })),
    price: { last: info.quote.p, date: info.quote.td, changePct: info.quote.cp ?? null, low52: info.quote.l52 ?? null, high52: info.quote.h52 ?? null, marketCap: info.marketCap ?? null },
    priceRef: o.changes, history, pe: Number.parseFloat(o.peRatio) || null,
    annual: a.periods.slice(0, 6), quarterly: qt.periods.slice(0, 20), ttm: a.ttm, segments,
    dividends: (dv[2]?.history ?? []).map((d: any) => ({ exDate: d.dt, amount: Number.parseFloat(d.amt), currency: String(d.amt).replace(/[\d.\s-]/g, '') || 'MYR', pay: d.pay })).filter((d: any) => Number.isFinite(d.amount)),
    feed,
    source: { name: 'S&P Global Market Intelligence via StockAnalysis', url: `${BASE}/${fin}`, date: qt.periods[0]?.end ?? a.periods[0]?.end, retrieved: today(), tier: 'secondary' },
  };
}

export async function fetchUniverse(): Promise<UniverseRow[]> {
  const rows: UniverseRow[] = [];
  for (let p = 1; p <= 6; p++) {
    const n = (await page('list/bursa-malaysia/', p > 1 ? `?page=${p}` : ''))[2];
    const cols: string[] = n.stockData.columns; const i = (k: string) => cols.indexOf(k);
    for (const r of n.stockData.rows) rows.push({ ticker: String(r[i('s')]).split('/').pop()!, name: r[i('n')], marketCap: r[i('marketCap')] ?? null, price: r[i('price')] ?? null, change: r[i('change')] ?? null, revenue: r[i('revenue')] ?? null });
    if (rows.length >= n.resultsCount || !n.stockData.rows.length) break;
  }
  return [...new Map(rows.map(r => [r.ticker, r])).values()];
}
