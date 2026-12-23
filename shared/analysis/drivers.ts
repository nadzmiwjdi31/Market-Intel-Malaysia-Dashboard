// "Why did it change?" answered arithmetically. Every bridge sums exactly to the reported change in net profit.
import type { Company, EvidenceClass, LineItem, Period } from '../types.ts';
import { curOf, money } from '../format.ts';
import { change, metric, priorYear } from './metrics.ts';

export interface BridgeStep { id: string; label: string; value: number; explain: string }
export interface Statement { text: string; cls: EvidenceClass }
const g = (p: Period, k: LineItem) => p.v[k] ?? null;

export function profitBridge(c: Company, cur: Period, prev: Period | null = priorYear(c, cur)): { from: number; to: number; steps: BridgeStep[] } | null {
  if (!prev) return null;
  const a = g(prev, 'netIncome'), b = g(cur, 'netIncome');
  if (a === null || b === null) return null;
  const d = (k: LineItem) => { const x = g(prev, k), y = g(cur, k); return x === null || y === null ? null : y - x; };
  const steps: BridgeStep[] = [];
  const add = (id: string, label: string, value: number | null, explain: string) => { if (value !== null && Math.abs(value) > 1) steps.push({ id, label, value, explain }); };
  if (c.bank) {
    add('nii', 'Net interest income', d('netInterestIncome'), 'Lending and securities income less funding cost');
    add('nonint', 'Fees, trading and other income', d('nonInterestIncome'), 'Non-interest income');
    const e = d('nonInterestExpense'), l = d('loanLosses'), t = d('tax');
    add('cost', 'Operating costs', e === null ? null : -e, 'Staff, technology and premises');
    add('provisions', 'Loan loss provisions', l === null ? null : -l, 'Charges for expected credit losses');
    add('tax', 'Tax', t === null ? null : -t, 'Income tax expense');
  } else {
    const r0 = g(prev, 'revenue'), r1 = g(cur, 'revenue'), o0 = g(prev, 'operatingIncome'), o1 = g(cur, 'operatingIncome');
    if (r0 && r1 && o0 !== null && o1 !== null) {
      add('volume', 'Revenue change at last year\'s margin', (r1 - r0) * (o0 / r0), 'What profit would have done if the operating margin had not moved');
      const g0 = g(prev, 'grossProfit'), g1 = g(cur, 'grossProfit');
      if (g0 !== null && g1 !== null) {
        add('gross', 'Gross margin', (g1 / r1 - g0 / r0) * r1, 'Pricing, mix and direct costs');
        add('overhead', 'Overheads relative to sales', ((o1 - g1) / r1 - (o0 - g0) / r0) * r1, 'Selling, administration and other operating costs');
      } else add('margin', 'Operating margin', (o1 / r1 - o0 / r0) * r1, 'Costs growing slower or faster than revenue');
      const i0 = g(prev, 'interestExpense'), i1 = g(cur, 'interestExpense'), p0 = g(prev, 'pretax'), p1 = g(cur, 'pretax');
      if (i0 !== null && i1 !== null) add('interest', 'Interest cost', -(i1 - i0), 'Finance cost on borrowings and leases');
      if (p0 !== null && p1 !== null) add('nonop', 'Non-operating and one-off items', p1 - o1 + (i1 ?? 0) - (p0 - o0 + (i0 ?? 0)), 'Associates, currency, disposals, impairments and interest income');
    }
    const t = d('tax'); add('tax', 'Tax', t === null ? null : -t, 'Income tax expense');
  }
  add('minority', 'Minority interests', d('minority'), 'Share of profit belonging to outside shareholders in subsidiaries');
  add('other', 'Unexplained by available lines', b - a - steps.reduce((s, x) => s + x.value, 0), 'Discontinued operations, preference distributions or lines the source does not provide');
  if (steps.at(-1)?.id === 'other' && Math.abs(steps.at(-1)!.value) < Math.max(Math.abs(b - a), Math.abs(a)) * 0.002) {
    const o = steps.pop()!; if (steps.length) { const m = steps.reduce((x, y) => (Math.abs(y.value) > Math.abs(x.value) ? y : x)); m.value += o.value; }
  }
  return { from: a, to: b, steps };
}

export function dupont(c: Company, p: Period) {
  const f = (q: Period | null) => {
    if (!q) return null;
    const r = q.v.revenue, i = q.v.netIncome, a = q.v.assets, e = q.v.commonEquity ?? q.v.equity;
    return r && i != null && a && e && e > 0 ? { margin: (i / r) * 100, turnover: r / a, leverage: a / e, roe: (i / e) * 100 } : null;
  };
  return { cur: f(p), prev: f(priorYear(c, p)) };
}

/** What changed, why, and what it could mean. The first two are arithmetic; the last is interpretation. */
export function explain(c: Company, p: Period): { what: Statement[]; why: Statement[]; so: Statement[] } {
  const cur = curOf(c), prev = priorYear(c, p), what: Statement[] = [], why: Statement[] = [], so: Statement[] = [];
  if (!prev) return { what: [{ text: `No comparable period a year before ${p.label} is held, so changes cannot be explained.`, cls: 'confirmed' }], why, so };
  const rg = metric(c, p, 'revenueGrowth'), ni = p.v.netIncome, n0 = prev.v.netIncome;
  if (rg !== null) what.push({ text: `Revenue ${rg >= 0 ? 'rose' : 'fell'} ${Math.abs(rg).toFixed(1)}% to ${money(p.v.revenue, cur)} in ${p.label}, from ${money(prev.v.revenue, cur)} in ${prev.label}.`, cls: 'confirmed' });
  if (ni != null && n0 != null) {
    const pg = metric(c, p, 'profitGrowth');
    what.push({ text: ni < 0 ? (n0 < 0 ? `Net loss ${ni < n0 ? 'widened' : 'narrowed'} to ${money(-ni, cur)} from ${money(-n0, cur)}.` : `Net profit of ${money(n0, cur)} turned into a net loss of ${money(-ni, cur)}.`) : n0 <= 0 ? `The company returned to a net profit of ${money(ni, cur)} from a loss of ${money(-n0, cur)}.` : `Net profit ${pg! >= 0 ? 'rose' : 'fell'} ${Math.abs(pg!).toFixed(1)}% to ${money(ni, cur)}.`, cls: 'confirmed' });
  }
  const plus = (x: number) => `${x > 0 ? '+' : ''}${money(x, cur)}`;
  const b = profitBridge(c, p, prev);
  if (ni != null && ni < 0 && (n0 ?? 0) >= 0) so.push({ text: 'A swing to a loss needs one question answered first: is it an impairment that will not repeat, or trading that will? The largest driver above shows where to look in the notes.', cls: 'interpretation' });
  if (b && b.steps.length) {
    const up = b.to >= b.from, s = [...b.steps].sort((x, y) => (up ? y.value - x.value : x.value - y.value));
    const lead = s.filter(x => (up ? x.value > 0 : x.value < 0)).slice(0, 2), off = s.filter(x => (up ? x.value < 0 : x.value > 0)).at(-1);
    if (lead.length) why.push({ text: `The largest ${up ? 'support to' : 'drag on'} profit was ${lead.map(x => `${x.label.toLowerCase()} (${plus(x.value)})`).join(', followed by ')}.`, cls: 'confirmed' });
    if (off && Math.abs(off.value) > Math.abs(b.to - b.from) * 0.1) why.push({ text: `Working the other way: ${off.label.toLowerCase()} (${plus(off.value)}).`, cls: 'confirmed' });
    const one = b.steps.find(x => x.id === 'nonop');
    if (one && Math.abs(one.value) > Math.abs(b.to - b.from) * 0.4 && Math.abs(one.value) > Math.abs(b.from) * 0.05) so.push({ text: `Non-operating items explain a large part of the move, so ${p.label} profit is a weak guide to the underlying run rate. Check the notes for the items involved.`, cls: 'interpretation' });
  }
  const om = change(c, p, 'opMargin'), cc = metric(c, p, 'cashConversion'), dd = change(c, p, 'debtToEquity'), nd = p.v.debt != null && prev.v.debt != null ? p.v.debt - prev.v.debt : null;
  if (!c.bank) {
    if (om.delta !== null && Math.abs(om.delta) >= 0.5) why.push({ text: `Operating margin moved from ${om.from!.toFixed(1)}% to ${om.to!.toFixed(1)}%.`, cls: 'confirmed' });
    if (rg !== null && om.delta !== null) {
      if (rg > 3 && om.delta < -1) so.push({ text: 'Growth is being bought with margin. If costs do not follow revenue down, a slowdown would hit profit harder than sales.', cls: 'interpretation' });
      if (rg < -3 && om.delta > 1) so.push({ text: 'Margin gains on falling sales usually reflect mix or cost cuts, which have a natural limit. Look for a return of volume.', cls: 'interpretation' });
      if (rg > 3 && om.delta > 1) so.push({ text: 'Revenue and margin rose together, which points to pricing power, better mix or scale. The test is whether it holds when input costs or competition turn.', cls: 'interpretation' });
    }
    if (cc !== null && p.kind === 'annual' && cc < 0.7) so.push({ text: `Only ${(cc * 100).toFixed(0)}% of net profit arrived as operating cash. Receivables, contract assets or inventory deserve a closer look.`, cls: 'interpretation' });
    if (nd !== null && prev.v.debt! > 0 && nd / prev.v.debt! > 0.15 && dd.to !== null) so.push({ text: `Debt grew ${((nd / prev.v.debt!) * 100).toFixed(0)}% to ${money(p.v.debt, cur)}. The return on what it funded needs to exceed the added interest.`, cls: 'interpretation' });
  } else {
    const cr = change(c, p, 'creditCost'), ci = change(c, p, 'costToIncome'), nim = change(c, p, 'nimProxy');
    if (nim.delta !== null && Math.abs(nim.delta) >= 0.03) why.push({ text: `Net interest income relative to assets moved from ${nim.from!.toFixed(2)}% to ${nim.to!.toFixed(2)}%.`, cls: 'confirmed' });
    if (cr.delta !== null && cr.delta < -0.05) so.push({ text: `Lower provisions helped (credit cost ${cr.to!.toFixed(2)}% against ${cr.from!.toFixed(2)}%). That support cannot repeat indefinitely.`, cls: 'interpretation' });
    if (cr.delta !== null && cr.delta > 0.05) so.push({ text: `Credit cost rose to ${cr.to!.toFixed(2)}%. One bad quarter is common; a second would suggest a trend in asset quality.`, cls: 'interpretation' });
    if (ci.delta !== null && ci.delta > 1) so.push({ text: `Costs grew faster than income (cost to income ${ci.to!.toFixed(1)}%).`, cls: 'interpretation' });
  }
  if (!so.length) so.push({ text: 'No single line changed enough to alter the view of the business on its own.', cls: 'interpretation' });
  return { what, why, so };
}
