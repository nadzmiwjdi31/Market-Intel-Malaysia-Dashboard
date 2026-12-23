import type { Company, LineItem, Period } from '../types.ts';

export type MetricId =
  | 'revenue' | 'netIncome' | 'ebitda' | 'eps' | 'dps' | 'ocf' | 'capex' | 'fcf' | 'netDebt' | 'cash' | 'debt' | 'equity'
  | 'revenueGrowth' | 'profitGrowth' | 'grossMargin' | 'opMargin' | 'ebitdaMargin' | 'netMargin' | 'roe' | 'roa'
  | 'debtToEquity' | 'netDebtToEbitda' | 'currentRatio' | 'interestCover' | 'cashConversion' | 'fcfMargin' | 'capexIntensity' | 'payout'
  | 'receivableDays' | 'inventoryDays'
  | 'costToIncome' | 'creditCost' | 'loanToDeposit' | 'nimProxy' | 'allowanceRatio';

export interface MetricDef { id: MetricId; name: string; unit: 'money' | 'pct' | 'x' | 'sen' | 'days'; formula: string; better: 'high' | 'low' | 'context'; for: 'all' | 'corporate' | 'bank' }
const M = (id: MetricId, name: string, unit: MetricDef['unit'], formula: string, better: MetricDef['better'] = 'high', f: MetricDef['for'] = 'all'): MetricDef => ({ id, name, unit, formula, better, for: f });
export const METRICS: MetricDef[] = [
  M('revenue', 'Revenue', 'money', 'As reported, standardised by the data provider'),
  M('revenueGrowth', 'Revenue growth', 'pct', 'Revenue ÷ revenue in the same period a year earlier − 1'),
  M('grossMargin', 'Gross margin', 'pct', 'Gross profit ÷ revenue', 'high', 'corporate'),
  M('opMargin', 'Operating margin', 'pct', 'Operating income ÷ revenue', 'high', 'corporate'),
  M('ebitda', 'EBITDA', 'money', 'Operating income + depreciation and amortisation', 'high', 'corporate'),
  M('ebitdaMargin', 'EBITDA margin', 'pct', 'EBITDA ÷ revenue', 'high', 'corporate'),
  M('netIncome', 'Net profit', 'money', 'Profit attributable to ordinary shareholders'),
  M('profitGrowth', 'Net profit growth', 'pct', 'Net profit ÷ net profit in the same period a year earlier − 1'),
  M('netMargin', 'Net margin', 'pct', 'Net profit ÷ revenue'),
  M('eps', 'Earnings per share', 'sen', 'Diluted earnings per share, in sen'),
  M('dps', 'Dividend per share', 'sen', 'Dividends declared for the period, in sen', 'context'),
  M('payout', 'Dividend payout', 'pct', 'Dividend per share ÷ earnings per share', 'context'),
  M('roe', 'Return on equity', 'pct', "Net profit ÷ average shareholders' equity. Quarters use the trailing 12 months."),
  M('roa', 'Return on assets', 'pct', 'Net profit ÷ average total assets. Quarters use the trailing 12 months.'),
  M('ocf', 'Operating cash flow', 'money', 'Net cash from operating activities', 'high', 'corporate'),
  M('capex', 'Capital expenditure', 'money', 'Purchases of property, plant and equipment', 'context', 'corporate'),
  M('fcf', 'Free cash flow', 'money', 'Operating cash flow − capital expenditure', 'high', 'corporate'),
  M('fcfMargin', 'Free cash flow margin', 'pct', 'Free cash flow ÷ revenue', 'high', 'corporate'),
  M('cashConversion', 'Cash conversion', 'x', 'Operating cash flow ÷ net profit', 'high', 'corporate'),
  M('capexIntensity', 'Capex intensity', 'pct', 'Capital expenditure ÷ revenue', 'context', 'corporate'),
  M('debt', 'Total debt', 'money', 'Borrowings and lease liabilities', 'context', 'corporate'),
  M('cash', 'Cash and short-term investments', 'money', 'Cash, equivalents and short-term investments', 'context', 'corporate'),
  M('netDebt', 'Net debt', 'money', 'Total debt − cash and short-term investments', 'low', 'corporate'),
  M('equity', 'Total equity', 'money', 'Including minority interests', 'context'),
  M('debtToEquity', 'Debt to equity', 'x', 'Total debt ÷ total equity', 'low', 'corporate'),
  M('netDebtToEbitda', 'Net debt to EBITDA', 'x', '(Total debt − cash) ÷ EBITDA. Quarters use the trailing 12 months.', 'low', 'corporate'),
  M('interestCover', 'Interest cover', 'x', 'Operating income ÷ interest expense', 'high', 'corporate'),
  M('currentRatio', 'Current ratio', 'x', 'Current assets ÷ current liabilities', 'high', 'corporate'),
  M('receivableDays', 'Receivable days', 'days', 'Trade receivables ÷ revenue × days in period', 'low', 'corporate'),
  M('inventoryDays', 'Inventory days', 'days', 'Inventory ÷ (revenue − gross profit) × days in period', 'low', 'corporate'),
  M('nimProxy', 'Net interest income to assets', 'pct', 'Net interest income ÷ average total assets, annualised. A proxy: reported NIM uses interest-earning assets.', 'high', 'bank'),
  M('costToIncome', 'Cost to income', 'pct', 'Non-interest expense ÷ (net interest income + non-interest income)', 'low', 'bank'),
  M('creditCost', 'Credit cost', 'pct', 'Loan loss provisions ÷ average gross loans, annualised', 'low', 'bank'),
  M('loanToDeposit', 'Loans to deposits', 'pct', 'Gross loans ÷ customer deposits', 'context', 'bank'),
  M('allowanceRatio', 'Loan loss allowance', 'pct', 'Allowance ÷ gross loans', 'context', 'bank'),
];
export const metricDef = Object.fromEntries(METRICS.map(m => [m.id, m])) as Record<MetricId, MetricDef>;
export const metricsFor = (c: Pick<Company, 'bank'>) => METRICS.filter(m => m.for === 'all' || m.for === (c.bank ? 'bank' : 'corporate'));

const n = (p: Period | null | undefined, k: LineItem): number | null => { const x = p?.v[k]; return typeof x === 'number' && Number.isFinite(x) ? x : null; };
const div = (a: number | null, b: number | null, k = 1) => (a === null || b === null || b === 0 ? null : (a / b) * k);
const avg = (a: number | null, b: number | null) => (a === null ? null : b === null ? a : (a + b) / 2);

export const periodsOf = (c: Company, kind: 'annual' | 'quarter') => (kind === 'annual' ? c.annual : c.quarterly);

/** The same period a year earlier, matched on end date so year-end changes never compare unlike periods. */
export function priorYear(c: Company, p: Period): Period | null {
  const list = p.kind === 'quarter' ? c.quarterly : c.annual, t = Date.parse(p.end);
  if (p.kind === 'ttm') return null;
  return list.find(q => Math.abs((t - Date.parse(q.end)) / 864e5 - 365.25) < 20) ?? null;
}

/** Trailing twelve months ending at a quarter; null unless four consecutive quarters exist. */
export function trailing(c: Company, p: Period, k: LineItem): number | null {
  if (p.kind !== 'quarter') return n(p, k);
  const i = c.quarterly.findIndex(q => q.end === p.end), w = c.quarterly.slice(i, i + 4);
  if (i < 0 || w.length < 4 || (Date.parse(w[0].end) - Date.parse(w[3].end)) / 864e5 > 290) return null;
  let s = 0; for (const q of w) { const x = n(q, k); if (x === null) return null; s += x; }
  return s;
}

export function metric(c: Company, p: Period | null | undefined, id: MetricId): number | null {
  if (!p) return null;
  const prev = priorYear(c, p), q = p.kind === 'quarter', yr = q ? 4 : 1, days = q ? 91 : 365;
  const flow = (k: LineItem) => trailing(c, p, k);
  const growth = (k: LineItem) => { const a = n(p, k), b = n(prev, k); return a === null || b === null || b <= 0 ? null : (a / b - 1) * 100; };
  const eq = n(p, 'commonEquity') ?? n(p, 'equity'), peq = n(prev, 'commonEquity') ?? n(prev, 'equity');
  const income = () => { const a = n(p, 'netInterestIncome'), b = n(p, 'nonInterestIncome'); return a === null || b === null ? null : a + b; };
  const nd = () => { const d = n(p, 'debt'), k = n(p, 'cash'); return d === null || k === null ? null : d - k; };
  switch (id) {
    case 'revenue': case 'netIncome': case 'ebitda': case 'ocf': case 'capex': case 'fcf': case 'cash': case 'debt': case 'equity': return n(p, id);
    case 'eps': case 'dps': { const x = n(p, id); return x === null ? null : x * 100; }
    case 'netDebt': return nd();
    case 'revenueGrowth': return growth('revenue');
    case 'profitGrowth': return growth('netIncome');
    case 'grossMargin': return div(n(p, 'grossProfit'), n(p, 'revenue'), 100);
    case 'opMargin': return div(n(p, 'operatingIncome'), n(p, 'revenue'), 100);
    case 'ebitdaMargin': return div(n(p, 'ebitda'), n(p, 'revenue'), 100);
    case 'netMargin': return div(n(p, 'netIncome'), n(p, 'revenue'), 100);
    // Negative or near-zero equity makes these ratios meaningless, so they are withheld rather than shown.
    case 'roe': { const e = avg(eq, peq); return e === null || e <= 0 || (eq ?? 0) <= 0 ? null : div(flow('netIncome'), e, 100); }
    case 'roa': return div(flow('netIncome'), avg(n(p, 'assets'), n(prev, 'assets')), 100);
    case 'debtToEquity': { const e = n(p, 'equity'); return e === null || e <= 0 ? null : div(n(p, 'debt'), e); }
    case 'netDebtToEbitda': { const e = flow('ebitda'); return e === null || e <= 0 ? null : div(nd(), e); }
    case 'currentRatio': return div(n(p, 'currentAssets'), n(p, 'currentLiabilities'));
    case 'interestCover': return div(n(p, 'operatingIncome'), n(p, 'interestExpense'));
    case 'cashConversion': { const i = n(p, 'netIncome'); return i === null || i <= 0 ? null : div(n(p, 'ocf'), i); }
    case 'fcfMargin': return div(n(p, 'fcf'), n(p, 'revenue'), 100);
    case 'capexIntensity': return div(n(p, 'capex'), n(p, 'revenue'), 100);
    case 'payout': { const e = n(p, 'eps'); return e === null || e <= 0 ? null : div(n(p, 'dps'), e, 100); }
    case 'receivableDays': return div(n(p, 'receivables'), n(p, 'revenue'), days);
    case 'inventoryDays': { const r = n(p, 'revenue'), g = n(p, 'grossProfit'); return r === null || g === null || r - g <= 0 ? null : div(n(p, 'inventory'), r - g, days); }
    case 'nimProxy': return div(n(p, 'netInterestIncome'), avg(n(p, 'assets'), n(prev, 'assets')), 100 * yr);
    case 'costToIncome': return div(n(p, 'nonInterestExpense'), income(), 100);
    case 'creditCost': return div(n(p, 'loanLosses'), avg(n(p, 'grossLoans'), n(prev, 'grossLoans')), 100 * yr);
    case 'loanToDeposit': return div(n(p, 'grossLoans'), n(p, 'deposits'), 100);
    case 'allowanceRatio': return div(n(p, 'loanAllowance'), n(p, 'grossLoans'), 100);
  }
}

export function fmtMetric(x: number | null, id: MetricId, cur = 'RM'): string {
  if (x === null || !Number.isFinite(x)) return '–';
  const u = metricDef[id].unit;
  if (id === 'netDebtToEbitda' && x < 0) return 'net cash';
  if (u === 'money') { const a = Math.abs(x), s = x < 0 ? '-' : ''; return a >= 1e9 ? `${s}${cur}${(a / 1e9).toFixed(a >= 1e11 ? 0 : a >= 1e10 ? 1 : 2)} bn` : `${s}${cur}${(a / 1e6).toFixed(a >= 1e8 ? 0 : 1)} m`; }
  if (u === 'pct') return `${x.toFixed(id === 'creditCost' || id === 'nimProxy' || id === 'allowanceRatio' ? 2 : 1)}%`;
  if (u === 'x') return `${x.toFixed(2)}x`;
  if (u === 'sen') return `${x.toFixed(1)} sen`;
  return `${x.toFixed(0)} days`;
}

export function change(c: Company, p: Period, id: MetricId): { from: number | null; to: number | null; delta: number | null } {
  const to = metric(c, p, id), prev = priorYear(c, p), from = metric(c, prev, id);
  return { from, to, delta: to === null || from === null ? null : to - from };
}

export const median = (xs: (number | null)[]) => { const a = xs.filter((x): x is number => x !== null).sort((x, y) => x - y); return a.length ? (a.length % 2 ? a[a.length >> 1] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2) : null; };
export function benchmark(peers: Company[], id: MetricId, kind: 'annual' | 'quarter' = 'annual') {
  const xs = peers.map(c => metric(c, periodsOf(c, kind)[0], id));
  return { median: median(xs), n: xs.filter(x => x !== null).length };
}
