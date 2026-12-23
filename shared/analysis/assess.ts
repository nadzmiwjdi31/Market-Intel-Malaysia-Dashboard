import type { Company, Rag } from '../types.ts';
import { curOf, money } from '../format.ts';
import { fmtMetric, metric, metricDef, periodsOf, type MetricId } from './metrics.ts';

/** Businesses paid daily by many customers run safely on lower current ratios. */
export const DAILY_CASH = new Set(['telecom', 'consumer', 'utilities', 'logistics']);

export interface Dimension { id: string; name: string; rag: Rag; text: string; metrics: { id: MetricId; value: number | null; period: string }[] }

/** Health by dimension. There is deliberately no single blended score: dimensions trade off differently by business model. */
export function assess(c: Company): Dimension[] {
  const a = c.annual[0], q = c.quarterly[0]; if (!a) return [];
  const bs = q && q.end > a.end ? q : a;
  const v = (id: MetricId, p = a) => metric(c, p, id), pack = (ids: MetricId[], p = a) => ids.map(id => ({ id, value: v(id, p), period: p.label }));
  const rag = (x: number | null, good: number, ok: number, high = true): Rag => (x === null ? 'none' : high ? (x >= good ? 'green' : x >= ok ? 'amber' : 'red') : x <= good ? 'green' : x <= ok ? 'amber' : 'red');
  const out: Dimension[] = [], cur = curOf(c);
  const roe = v('roe'), pg = v('profitGrowth'), qg = q ? v('profitGrowth', q) : null, loss = (a.v.netIncome ?? 0) < 0;
  out.push({ id: 'profitability', name: 'Profitability', rag: loss ? 'red' : rag(roe, 10, 5), text: loss ? `Made a net loss in ${a.label}.` : roe === null ? 'Return on equity cannot be calculated from the data held.' : `Earned ${roe.toFixed(1)}% on equity in ${a.label}, with a net margin of ${fmtMetric(v('netMargin'), 'netMargin')}.`, metrics: pack(c.bank ? ['roe', 'roa', 'netMargin'] : ['roe', 'opMargin', 'netMargin']) });
  const qloss = (q?.v.netIncome ?? 1) < 0;
  out.push({ id: 'momentum', name: 'Earnings momentum', rag: qloss ? 'red' : qg === null ? rag(pg, 3, -10) : qg >= 3 ? 'green' : qg >= -10 ? 'amber' : 'red', text: qloss ? `Reported a net loss in ${q.label}.` : qg !== null ? `Net profit in ${q.label} was ${qg >= 0 ? 'up' : 'down'} ${Math.abs(qg).toFixed(0)}% on a year earlier${pg !== null ? `, against ${pg >= 0 ? '+' : ''}${pg.toFixed(0)}% for ${a.label}` : ''}.` : pg !== null ? `Net profit changed ${pg.toFixed(0)}% in ${a.label}.` : 'No like-for-like growth rate can be calculated, usually because one period was a loss.', metrics: [...pack(['revenueGrowth', 'profitGrowth'], q ?? a)] });
  if (c.bank) {
    const cr = v('creditCost'), ci = v('costToIncome'), ld = metric(c, bs, 'loanToDeposit');
    out.push({ id: 'asset-quality', name: 'Asset quality', rag: rag(cr, 0.25, 0.5, false), text: cr === null ? 'Credit cost not available.' : `Provisions cost ${cr.toFixed(2)}% of loans in ${a.label}. Allowances stand at ${fmtMetric(v('allowanceRatio'), 'allowanceRatio')} of gross loans.`, metrics: pack(['creditCost', 'allowanceRatio']) });
    out.push({ id: 'efficiency', name: 'Efficiency', rag: rag(ci, 45, 55, false), text: ci === null ? 'Not available.' : `Spent ${ci.toFixed(0)} sen of every ringgit of income on operating costs.`, metrics: pack(['costToIncome', 'nimProxy']) });
    out.push({ id: 'funding', name: 'Funding', rag: rag(ld, 95, 105, false), text: ld === null ? 'Not available.' : `Loans equal ${ld.toFixed(0)}% of deposits at ${bs.label}. Capital ratios are not in this dataset; read the Pillar 3 report.`, metrics: pack(['loanToDeposit'], bs) });
    return out;
  }
  const nd = metric(c, bs, 'netDebt'), nde = metric(c, bs, 'netDebtToEbitda') ?? v('netDebtToEbitda'), de = metric(c, bs, 'debtToEquity'), ic = v('interestCover'), eq = bs.v.equity ?? null;
  out.push({ id: 'balance-sheet', name: 'Balance sheet', rag: eq !== null && eq <= 0 ? 'red' : nd !== null && nd <= 0 ? 'green' : nde === null ? (de === null ? 'none' : rag(de, 0.6, 1.2, false)) : (ic !== null && ic < 1.5) || nde > 4.5 ? 'red' : nde > 2.5 || (ic !== null && ic < 3) ? 'amber' : 'green', text: eq !== null && eq <= 0 ? `Total equity is negative (${money(eq, cur)}).` : nd !== null && nd <= 0 ? `Holds net cash of ${money(-nd, cur)} at ${bs.label}.` : `Net debt is ${money(nd, cur)}${nde !== null ? `, or ${nde.toFixed(1)}x EBITDA` : ''}; interest is covered ${fmtMetric(ic, 'interestCover')}.`, metrics: [...pack(['debtToEquity', 'netDebtToEbitda'], bs), ...pack(['interestCover'])] });
  const cr = metric(c, bs, 'currentRatio');
  out.push({ id: 'liquidity', name: 'Liquidity', rag: DAILY_CASH.has(c.industry) ? rag(cr, 1, 0.5) : rag(cr, 1.3, 0.9), text: cr === null ? 'Not available.' : `Current assets cover short-term liabilities ${cr.toFixed(2)} times at ${bs.label}. Cash and short-term investments are ${money(bs.v.cash, cur)}.`, metrics: pack(['currentRatio', 'cash'], bs) });
  const cc = v('cashConversion'), fcf = v('fcf');
  out.push({ id: 'cash', name: 'Cash generation', rag: fcf === null ? 'none' : fcf < 0 ? ((a.v.ocf ?? 0) > 0 ? 'amber' : 'red') : cc !== null && cc < 0.7 ? 'amber' : 'green', text: fcf === null ? 'Not available.' : `${fcf < 0 ? 'Free cash flow was negative' : 'Generated free cash flow'} (${money(fcf, cur)}) in ${a.label} after capital expenditure of ${money(a.v.capex, cur)}.`, metrics: pack(['ocf', 'capex', 'fcf', 'cashConversion']) });
  return out;
}

export interface Gap { text: string; level: 'missing' | 'outdated' | 'note' }
/** What the reader cannot rely on. */
export function dataGaps(c: Company, now = Date.now()): Gap[] {
  const g: Gap[] = [], old = (iso: string) => Math.floor((now - Date.parse(iso)) / 864e5);
  if (!c.annual.length && !c.quarterly.length) return [{ level: 'missing', text: 'No financial periods are held. Add figures by hand or take them from an uploaded report.' }];
  const l = [c.quarterly[0], c.annual[0]].filter(Boolean).sort((x, y) => y.end.localeCompare(x.end))[0];
  if (old(l.end) > 200) g.push({ level: 'outdated', text: `The latest figures are for ${l.label}, ${old(l.end)} days ago. A newer report is probably available.` });
  if (c.annual.length < 5) g.push({ level: 'missing', text: `Only ${c.annual.length} annual period${c.annual.length === 1 ? '' : 's'} held, so five-year analysis is incomplete.` });
  const a = c.annual[0];
  if (a) { const miss = (c.bank ? ['roe', 'costToIncome', 'creditCost'] : ['grossMargin', 'opMargin', 'interestCover', 'currentRatio', 'fcf']).filter(id => metric(c, a, id as MetricId) === null).map(id => metricDef[id as MetricId].name.toLowerCase()); if (miss.length) g.push({ level: 'missing', text: `Not available for ${a.label}: ${miss.join(', ')}.` }); }
  if (c.listed && c.source.tier === 'secondary') g.push({ level: 'note', text: 'Figures are standardised by a data provider and can differ from the filed accounts, mainly in operating income, debt (leases included) and one-off items. Upload the report to check them.' });
  if (!c.profile?.ownership) g.push({ level: 'missing', text: 'Major shareholders, full board and subsidiaries are not in the open dataset. Find them in the annual report and record them under Profile.' });
  return g;
}

export { periodsOf };
