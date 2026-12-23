import type { Company } from '../types.ts';
import { industryById } from '../research/industries.ts';
import { benchmark, fmtMetric, metric, metricDef, type MetricId } from './metrics.ts';
import { dupont } from './drivers.ts';

export interface Comparison { cautions: string[]; reasons: string[]; profiles: { id: string; strengths: string[]; weaknesses: string[] }[] }
const CORP: MetricId[] = ['revenueGrowth', 'opMargin', 'roe', 'netDebtToEbitda', 'interestCover', 'currentRatio', 'cashConversion', 'fcfMargin'];
const BANK: MetricId[] = ['revenueGrowth', 'roe', 'roa', 'costToIncome', 'creditCost', 'nimProxy', 'loanToDeposit'];

/** Explains differences between companies. No overall ranking is produced: the reader sees where each one leads and why. */
export function compare(cs: Company[], peersOf: (c: Company) => Company[]): Comparison {
  const cautions: string[] = [], reasons: string[] = [];
  const inds = [...new Set(cs.map(c => c.industry))], banks = cs.filter(c => c.bank).length;
  if (inds.length > 1) cautions.push(`These companies work in ${inds.length} industries (${inds.map(i => industryById[i].short.toLowerCase()).join(', ')}). Margins, debt and capital spending differ by business model, so a higher or lower figure is not better or worse in itself.`);
  if (banks && banks < cs.length) cautions.push('Banks fund themselves with deposits. Leverage, liquidity and cash flow ratios are left blank for them.');
  for (const i of inds) cautions.push(`${industryById[i].short}: ${industryById[i].metricNote}`);
  const ends = [...new Set(cs.map(c => c.annual[0]?.end).filter(Boolean))].sort();
  if (ends.length > 1 && (Date.parse(ends.at(-1)!) - Date.parse(ends[0])) / 864e5 > 60) cautions.push('Financial year-ends differ by more than two months, so the annual figures cover different trading conditions.');

  const profiles = cs.map(c => {
    const peers = peersOf(c).filter(p => p.id !== c.id), a = c.annual[0], strengths: string[] = [], weaknesses: string[] = [];
    if (a) for (const id of c.bank ? BANK : CORP) {
      const x = metric(c, a, id), b = benchmark(peers, id).median, d = metricDef[id]; if (x === null || b === null || d.better === 'context' || peers.length < 2) continue;
      const gap = (x - b) * (d.better === 'high' ? 1 : -1), rel = gap / Math.max(Math.abs(b), d.unit === 'pct' ? 4 : 0.5);
      if (Math.abs(rel) < 0.25) continue;
      (rel > 0 ? strengths : weaknesses).push(`${d.name} ${fmtMetric(x, id)}, against a peer median of ${fmtMetric(b, id)}`);
    }
    return { id: c.id, strengths: strengths.slice(0, 5), weaknesses: weaknesses.slice(0, 5) };
  });

  const r = cs.map(c => ({ c, d: c.annual[0] ? dupont(c, c.annual[0]).cur : null })).filter(x => x.d).sort((x, y) => y.d!.roe - x.d!.roe);
  if (r.length >= 2) {
    const h = r[0], l = r.at(-1)!, H = h.d!, L = l.d!;
    if (H.roe - L.roe > 1) {
      const parts: [string, number, string][] = L.margin > 0 && H.margin > 0 ? [['net margin', Math.log(H.margin / L.margin), `${H.margin.toFixed(1)}% against ${L.margin.toFixed(1)}%`], ['asset turnover', Math.log(H.turnover / L.turnover), `${H.turnover.toFixed(2)}x against ${L.turnover.toFixed(2)}x`], ['leverage', Math.log(H.leverage / L.leverage), `${H.leverage.toFixed(1)}x against ${L.leverage.toFixed(1)}x assets to equity`]] : [];
      const lead = parts.sort((x, y) => y[1] - x[1])[0];
      reasons.push(`${h.c.name} earned ${H.roe.toFixed(1)}% on year-end equity in ${h.c.annual[0].label}; ${l.c.name} earned ${L.roe.toFixed(1)}% in ${l.c.annual[0].label}.${lead ? ` The main source of the gap is ${lead[0]} (${lead[2]}).` : ' The lower figure reflects a loss.'}`);
      if (lead?.[0] === 'leverage') reasons.push('Because the gap comes mostly from leverage, the higher return carries more financial risk rather than showing a better business.');
      if (lead?.[0] === 'net margin') reasons.push('A margin-led gap usually reflects pricing power, mix or cost position. It is more durable than one built on debt, but it attracts competition.');
      if (lead?.[0] === 'asset turnover') reasons.push('The leader generates more sales from each ringgit of assets, which points to an asset-light model or fuller use of capacity.');
    }
  }
  for (const id of ['revenueGrowth', 'opMargin'] as MetricId[]) {
    const xs = cs.map(c => ({ c, x: metric(c, c.quarterly[0], id), y: metric(c, c.annual[0], id) })).filter(v => v.x !== null && v.y !== null);
    if (xs.length < 2) continue;
    const up = xs.reduce((p, q) => (q.x! - q.y! > p.x! - p.y! ? q : p)), dn = xs.reduce((p, q) => (q.x! - q.y! < p.x! - p.y! ? q : p));
    if (up.x! - up.y! > 2) reasons.push(`${up.c.name} is improving on ${metricDef[id].name.toLowerCase()}: ${fmtMetric(up.x, id)} in ${up.c.quarterly[0].label} against ${fmtMetric(up.y, id)} for ${up.c.annual[0].label}.`);
    if (dn !== up && dn.x! - dn.y! < -2) reasons.push(`${dn.c.name} is weakening on ${metricDef[id].name.toLowerCase()}: ${fmtMetric(dn.x, id)} in ${dn.c.quarterly[0].label} against ${fmtMetric(dn.y, id)} for ${dn.c.annual[0].label}.`);
  }
  return { cautions, reasons, profiles };
}
