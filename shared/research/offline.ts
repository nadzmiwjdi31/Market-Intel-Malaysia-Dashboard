// The assistant without an AI model: structured answers composed from the same evidence and engines.
import type { Company, Development, MacroData, Risk } from '../types.ts';
import { curOf, date, money } from '../format.ts';
import { assess, dataGaps } from '../analysis/assess.ts';
import { compare } from '../analysis/compare.ts';
import { explain } from '../analysis/drivers.ts';
import { EXPOSURE } from '../analysis/exposure.ts';
import { fmtMetric, metric, type MetricId } from '../analysis/metrics.ts';
import { ragOf } from '../analysis/risk.ts';
import { findIndustries, tokens, type Item } from './evidence.ts';
import { industryById } from './industries.ts';

export type Intent = 'health' | 'compare' | 'why' | 'risks' | 'currency' | 'rates' | 'policy' | 'documents' | 'strategy' | 'outlook' | 'general';
export function intentOf(q: string, n: number): Intent {
  const s = q.toLowerCase();
  if (/\b(differences?|compare|changed?)\b.*\b(reports?|documents?)\b/.test(s)) return 'documents';
  if (/ringgit|currency|\bfx\b|exchange rate|us dollar/.test(s)) return 'currency';
  if (/\bopr\b|interest rate|rate (hike|cut|rise)/.test(s)) return 'rates';
  if (/strateg/.test(s)) return 'strategy';
  if (/outlook|guidance|prospect/.test(s)) return 'outlook';
  if (/\b(policy|budget|subsid|tariff|wage|tax|benefit|incentive|regulation)/.test(s) && n !== 1) return 'policy';
  if (n >= 2 && /stronger|better|compare|versus|\bvs\b|which|outperform|differ/.test(s)) return 'compare';
  if (/\bwhy\b|decline|fell|drop|rose|increase|grew|cause/.test(s)) return 'why';
  if (/risk|threat|vulnerab|warning/.test(s)) return 'risks';
  if (n >= 2) return 'compare';
  return n === 1 ? 'health' : 'general';
}

export function offlineAnswer(q: string, ctx: { companies: Company[]; items: Item[]; all: Company[]; developments: Development[]; macro?: MacroData; risksOf: (c: Company) => Risk[] }): string {
  const { companies: cs, items } = ctx, intent = intentOf(q, cs.length), c = cs[0];
  const cite = (pred: (i: Item) => boolean, max = 1) => { const x = items.filter(pred).slice(0, max).map(i => i.id); return x.length ? ` [${x.join(', ')}]` : ''; };
  const fin = (co: Company, label: string) => cite(i => i.kind === 'financials' && i.companyId === co.id && i.label.endsWith(label));
  let ex = '', ev: string[] = [], an: string[] = [], ri: string[] = [], im: string[] = [], de: string[] = [];
  const gaps = cs.flatMap(x => dataGaps(x).filter(g => g.level !== 'note').map(g => `${x.name}: ${g.text}`));
  const row = (co: Company, ids: MetricId[], quarter = false) => { const p = quarter ? co.quarterly[0] : co.annual[0]; return p ? `[Fact] ${co.name}, ${p.label}${quarter ? ' (unaudited quarter)' : ''}: ${ids.map(id => { const x = metric(co, p, id); return x === null ? '' : `${lower(id)} ${fmtMetric(x, id, curOf(co))}`; }).filter(Boolean).join(', ')}.${fin(co, p.label)}` : ''; };
  const docs = (n: number) => items.filter(i => i.kind === 'document').slice(0, n).map(i => `[Fact] ${i.label} states: “${i.text.replace(/\s+/g, ' ').slice(0, 260).trim()}…” [${i.id}]`);

  if (!c && intent !== 'policy') {
    const inds = findIndustries(q), D = rank(q, ctx.developments).filter(d => !inds.length || d.industries.some(i => inds.includes(i.id))).slice(0, 5);
    ex = D.length ? `The desk holds ${D.length} relevant developments, listed below. A direct conclusion needs an AI model or a named company.` : 'The question does not name a company, industry or policy the desk can match. Try a company name or ticker, for example "Is Tenaga financially healthy?"';
    ev = D.map(d => `[Fact] ${date(d.date)}: ${d.title}.${cite(i => i.label === d.title)}`).concat(docs(3)); an = D.slice(0, 3).map(d => `[Opinion] ${d.implication}`); ri = ['Developments are a curated selection and not a complete news feed.'];
    im = inds.map(i => `${industryById[i].name}: ${industryById[i].medium}`); de = ['Name the company or industry you want to test.'];
  } else if (intent === 'policy') {
    const D = rank(q, ctx.developments).slice(0, 2);
    if (!D.length) { ex = 'No policy development held by the desk matches this question.'; de = ['Add the development under Market Overview, with its source, and ask again.']; }
    else {
      const pos = new Set(D.flatMap(d => d.industries.filter(i => i.effect === 'positive').map(i => i.id))), neg = new Set(D.flatMap(d => d.industries.filter(i => i.effect === 'negative').map(i => i.id)));
      const inI = (s: Set<string>) => ctx.all.filter(x => s.has(x.industry)).map(x => x.name.replace(/ Berhad$/, ''));
      ex = `${D[0].title}. ${pos.size ? `The industries most likely to benefit are ${[...pos].map(i => industryById[i].short.toLowerCase()).join(', ')}.` : 'No industry is a clear beneficiary on the evidence held.'} ${neg.size ? `Those most likely to bear a cost are ${[...neg].map(i => industryById[i].short.toLowerCase()).join(', ')}.` : ''} Confidence: low to medium, because company-level exposure is rarely disclosed.`;
      ev = D.map(d => `${d.evidence === 'confirmed' ? '[Fact]' : '[Fact] Reported:'} ${d.summary}${cite(i => i.label === d.title)}`); an = D.map(d => `[Opinion] ${d.implication}`);
      if (pos.size) an.push(`Tracked companies in the industries that may benefit: ${inI(pos).join(', ')}. Being in the industry is not proof of benefit.`);
      if (neg.size) an.push(`Tracked companies in the industries that may bear a cost: ${inI(neg).join(', ')}.`);
      ri = ['Implementation dates, exemptions and rates can change before gazettement.', 'The link from policy to company is judgement about the industry, not disclosed company data.']; im = ['Benefits arrive only when they show in orders, margins or tax. Watch the first quarterly report after implementation.']; de = ['Shortlist two or three companies and check their disclosures for a quantified effect.', 'Track the policy as a risk on each exposed company.'];
    }
  } else if (intent === 'documents' && items.some(i => i.kind === 'document')) {
    const D = [...new Set(items.filter(i => i.kind === 'document').map(i => i.source.name))];
    ex = `Relevant passages were found in ${D.length} document${D.length === 1 ? '' : 's'}. Use Compare in Reports & Documents for a line-by-line list of changed figures and risk wording. Without an AI model the desk can quote documents but not summarise differences in argument.`; ev = docs(8); an = ['Each quotation is copied from the page cited.']; ri = ['Reports may cover different lengths of period.']; im = ['Changes in risk wording often come before changes in results.']; de = ['Open the documents side by side and read the cited pages.'];
  } else if (intent === 'compare') {
    const r = compare(cs, x => ctx.all.filter(y => y.industry === x.industry)), dims = cs.map(x => ({ x, a: assess(x) })), bs = dims.map(({ x, a }) => ({ x, d: a.find(y => y.id === (x.bank ? 'funding' : 'balance-sheet')) }));
    const wantsBS = /balance sheet|debt|leverage|gearing|solven/i.test(q);
    ex = wantsBS && cs.every(x => !x.bank) ? (() => { const s = [...bs].map(b => ({ ...b, v: metric(b.x, b.x.quarterly[0] ?? b.x.annual[0], 'netDebtToEbitda'), nd: metric(b.x, b.x.quarterly[0] ?? b.x.annual[0], 'netDebt') })).sort((a, b) => ((a.nd ?? 0) <= 0 ? -1 : a.v ?? 99) - ((b.nd ?? 0) <= 0 ? -1 : b.v ?? 99)); return `On the figures held, ${s[0].x.name} has the stronger balance sheet. ${s.map(b => `${b.x.name}: ${b.d?.text}`).join(' ')} Confidence: medium.`; })() : `${r.reasons[0] ?? 'The figures held do not show a clear gap in returns.'} There is no single winner across all dimensions. Confidence: medium.`;
    ev = cs.flatMap(x => [row(x, x.bank ? ['revenue', 'netIncome', 'roe', 'costToIncome', 'creditCost'] : ['revenue', 'opMargin', 'roe', 'debtToEquity', 'netDebtToEbitda', 'fcf']), row(x, ['revenueGrowth', 'profitGrowth'], true)]).filter(Boolean);
    an = [...r.reasons.slice(1), ...r.profiles.flatMap(p => { const x = cs.find(y => y.id === p.id)!; return [p.strengths[0] && `[Opinion] ${x.name}, relative strength: ${p.strengths[0]}.`, p.weaknesses[0] && `[Opinion] ${x.name}, relative weakness: ${p.weaknesses[0]}.`].filter(Boolean) as string[]; })];
    ri = [...r.cautions, ...gaps]; im = cs.map(x => `${x.name}: ${ctx.risksOf(x)[0] ? `the leading risk is “${ctx.risksOf(x)[0].title.toLowerCase()}”.` : 'no rule-based risk is open.'}`); de = ['Decide which dimension matters for your purpose (credit, partnership or investment) before choosing.', 'Compare the next quarterly results on the same measures.'];
  } else if (intent === 'why') {
    const wantQ = /quarter|recent|latest|q[1-4]/i.test(q), p = wantQ ? c.quarterly[0] ?? c.annual[0] : c.annual[0] ?? c.quarterly[0], e = explain(c, p), chg = metric(c, p, 'profitGrowth'), saysDown = /declin|fell|fall|drop|lower|worse/i.test(q), e2 = c.quarterly[0] && p !== c.quarterly[0] ? explain(c, c.quarterly[0]) : null;
    ex = `${saysDown && chg !== null && chg > 0 ? `The premise does not hold for ${p.label}: net profit rose ${chg.toFixed(1)}%. ` : ''}${e.what.map(s => s.text).join(' ')} ${e.why[0]?.text ?? ''} Confidence: high on the arithmetic, medium on the business cause.`;
    ev = [row(c, c.bank ? ['revenue', 'netIncome', 'nimProxy', 'creditCost'] : ['revenue', 'opMargin', 'netIncome', 'interestCover']), row(c, ['revenueGrowth', 'profitGrowth'], true), ...docs(3)].filter(Boolean); an = [...e.why.map(s => `[Fact] ${s.text}${cite(i => i.kind === 'analysis' && i.companyId === c.id && i.label.includes(p.label))}`), ...(e2 ? [`More recently: ${e2.what.map(s => s.text).join(' ')} ${e2.why[0]?.text ?? ''}`] : [])];
    ri = ['The bridge shows which line moved, not why management decisions or markets moved it. The management discussion in the quarterly report gives the stated reason.', ...gaps]; im = e.so.map(s => `[Opinion] ${s.text}`); de = ['Upload the matching quarterly report and compare the stated reason with the bridge.', 'Watch whether the largest driver repeats next quarter.'];
  } else if (intent === 'risks') {
    const R = ctx.risksOf(c), top = R.slice(0, 5); ex = top.length ? `The largest risks for ${c.name} on the evidence held are: ${top.slice(0, 3).map(r => r.title.toLowerCase()).join('; ')}. Confidence: medium.` : `No rule-based risk is open for ${c.name}. That means no threshold was crossed, not that there is no risk.`;
    ev = top.map(r => `${r.evidenceClass === 'confirmed' ? '[Fact]' : r.evidenceClass === 'reported' ? '[Fact] Reported:' : '[Opinion]'} ${r.title} (${ragOf(r)}; probability ${r.probability}/5, impact ${r.impact}/5). ${r.description}${cite(i => i.kind === 'risk' && i.companyId === c.id && i.label === r.title)}`); an = top.slice(0, 3).map(r => `[Opinion] ${r.title}: ${r.implications}`); ri = ['Scores are set by rules and general judgement. Change the thresholds in Settings to suit your purpose.', ...gaps]; im = [`Watch: ${[...new Set(top.flatMap(r => r.indicators.slice(0, 1)))].join('; ')}.`]; de = top.slice(0, 3).map(r => r.mitigations[0]).filter(Boolean);
  } else if (intent === 'currency' || intent === 'rates') {
    const x = EXPOSURE[c.industry], k = intent === 'currency' ? x.fxWeak : x.ratesUp, fx = ctx.macro?.series[intent === 'currency' ? 'fx_usd' : 'opr'], last = fx?.points.at(-1), geo = c.segments?.find(s => /geograph/i.test(s.title)), dom = geo?.rows.find(r => /malaysia/i.test(r.name)), tot = geo?.rows.reduce((s, r) => s + (r.values[0] ?? 0), 0) ?? 0, share = dom?.values[0] && tot > 0 ? (1 - dom.values[0] / tot) * 100 : null;
    const p = c.annual[0], r = p?.v.interestExpense != null && p.v.debt ? p.v.debt * 0.0025 : null;
    ex = `${intent === 'currency' ? 'A weaker ringgit' : 'A higher policy rate'} most likely ${k.effect === 'helps' ? 'helps' : k.effect === 'hurts' ? 'hurts' : k.effect === 'limited' ? 'has a limited effect on' : 'has mixed effects on'} ${c.name}. ${k.why} Confidence: low to medium, because this rests on the industry and not on disclosed hedging.`;
    ev = [last ? `[Fact] ${fx!.name}: ${last[1]} ${fx!.unit} on ${date(last[0])}.${cite(i => i.label === fx!.name)}` : '', share !== null ? `[Fact] ${share.toFixed(0)}% of ${geo!.periods[0]} revenue came from outside Malaysia.${cite(i => i.label === `${c.name}: segments`)}` : '', intent === 'rates' && r !== null ? `[Estimate] If all debt repriced, a 25 basis point rise would add about ${money(r, curOf(c))} a year, against pretax profit of ${money(p.v.pretax, curOf(c))} in ${p.label}. Fixed-rate debt lowers this.${fin(c, p.label)}` : '', row(c, c.bank ? ['netIncome', 'nimProxy'] : ['opMargin', 'interestCover', 'netDebtToEbitda'])].filter(Boolean);
    an = [`[Opinion] ${k.why}`, `[Assumption] Hedging, contract currency and pass-through follow the industry norm. The company may differ.`]; ri = [`${k.watch}: not in the open dataset.`, 'The effect depends on speed: gradual moves can be priced in, sudden ones cannot.', ...gaps]; im = [k.effect === 'helps' ? 'Margin gains from currency should be separated from operating improvement.' : 'Margins would absorb the change first, then prices or spending plans.']; de = ['Read the foreign currency and interest rate sensitivity table in the annual report notes.', `Track ${k.watch.toLowerCase()}.`];
  } else {
    const A = assess(c), bad = A.filter(d => d.rag === 'red'), mid = A.filter(d => d.rag === 'amber'), good = A.filter(d => d.rag === 'green'), noDoc = ['strategy', 'outlook'].includes(intent) && !items.some(i => i.kind === 'document');
    ex = noDoc ? `The desk holds no uploaded report for ${c.name}, so ${intent === 'strategy' ? 'changes in strategy' : "management's outlook"} cannot be judged from primary text. On financial performance alone: ${bad.length ? `there are weaknesses in ${bad.map(d => d.name.toLowerCase()).join(' and ')}.` : 'no dimension is rated red.'}` : `${c.name} ${bad.length >= 2 ? 'shows financial strain' : bad.length === 1 ? 'is mixed, with one clear weakness' : mid.length > good.length ? 'is sound but has several points to watch' : 'looks financially healthy on the figures held'}. ${good.length ? `Stronger: ${good.map(d => d.name.toLowerCase()).join(', ')}. ` : ''}${mid.length ? `To watch: ${mid.map(d => d.name.toLowerCase()).join(', ')}. ` : ''}${bad.length ? `Weak: ${bad.map(d => d.name.toLowerCase()).join(', ')}. ` : ''}Confidence: medium.`;
    ev = [row(c, c.bank ? ['revenue', 'netIncome', 'roe', 'costToIncome', 'creditCost'] : ['revenue', 'netIncome', 'roe', 'netDebtToEbitda', 'interestCover', 'fcf']), row(c, ['revenueGrowth', 'profitGrowth'], true), ...docs(4)].filter(Boolean); an = A.map(d => `${d.name}: ${d.text}`); const R = ctx.risksOf(c).slice(0, 3); ri = [...R.map(r => `${r.title}.${cite(i => i.kind === 'risk' && i.label === r.title)}`), ...gaps]; im = explain(c, c.annual[0] ?? c.quarterly[0]).so.map(s => `[Opinion] ${s.text}`); de = noDoc ? ['Upload the last two or more annual reports, then ask again.'] : ['For credit: test interest cover and cash against debt due within a year.', 'For partnership: check order book, customer concentration and related parties in the annual report.', 'Recheck after the next quarterly result.'];
  }
  const b = (x: string[]) => (x.length ? x.map(t => `- ${t}`).join('\n') : '- Nothing further on the evidence held.');
  return `## Executive Assessment\n${ex}\n\n## Supporting Evidence\n${b(ev)}\n\n## Analysis\n${b(an)}\n\n## Risks & Uncertainties\n${b(ri)}\n\n## Implications\n${b(im)}\n\n## Decision Considerations\n${b(de)}`;
}
const NAMES: Partial<Record<MetricId, string>> = { revenue: 'revenue', netIncome: 'net profit', roe: 'ROE', opMargin: 'operating margin', debtToEquity: 'debt to equity', netDebtToEbitda: 'net debt to EBITDA', fcf: 'free cash flow', interestCover: 'interest cover', costToIncome: 'cost to income', creditCost: 'credit cost', nimProxy: 'net interest income to assets', revenueGrowth: 'revenue growth', profitGrowth: 'profit growth' };
const lower = (id: MetricId) => NAMES[id] ?? id;
const COMMON = new Set(['malaysia', 'malaysian', 'benefit', 'particular', 'policy', 'government', 'affect', 'happen', 'mean']);
const rank = (q: string, D: Development[]) => { const t = new Set(tokens(q).filter(x => !COMMON.has(x))), hits = (s: string) => new Set(tokens(s).filter(x => t.has(x))).size; return D.map(d => ({ d, s: hits(d.title) * 4 + hits(`${d.summary} ${d.category}`) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s).map(x => x.d); };
