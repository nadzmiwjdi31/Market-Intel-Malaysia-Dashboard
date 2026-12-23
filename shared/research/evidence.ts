// Everything the assistant may rely on is assembled here, numbered, and shown to the user. Answers cite these numbers.
import type { Company, Development, DocMeta, IndustryId, MacroData, Risk, SourceRef } from '../types.ts';
import { curOf, date, money, periodOf } from '../format.ts';
import { fmtMetric, metric, metricDef, metricsFor, type MetricId } from '../analysis/metrics.ts';
import { explain } from '../analysis/drivers.ts';
import { dataGaps } from '../analysis/assess.ts';
import { EXPOSURE } from '../analysis/exposure.ts';
import { INDUSTRIES, industryById } from './industries.ts';
import { norm } from '../docs/extract.ts';

export interface Item { id: string; kind: 'financials' | 'analysis' | 'document' | 'macro' | 'development' | 'risk' | 'industry' | 'note'; label: string; text: string; source: SourceRef; docId?: string; page?: number; companyId?: string }

const STOP = new Set('the a an of to in is are was were be been and or for on at by with from as it its this that these those what which who how why does do did has have had can could would should will than then there their they company companies berhad bhd group about into over more most between under not any our we you i me my'.split(' '));
export const tokens = (s: string) => norm(s).split(' ').filter(w => w.length > 1 && !STOP.has(w)).map(w => w.replace(/(ies)$/, 'y').replace(/(ing|ed|es|s)$/, m => (m === 's' || m === 'es' ? '' : m)));

export interface Passage { docId: string; name: string; page: number; text: string; score: number }
/** BM25 over page passages. */
export function searchPassages(docs: { id: string; name: string; pages: string[] }[], query: string, k = 12): Passage[] {
  const P: { docId: string; name: string; page: number; text: string; tf: Map<string, number>; len: number }[] = [];
  for (const d of docs) d.pages.forEach((p, i) => {
    const words = p.replace(/\s+/g, ' ').trim(); if (words.length < 30) return;
    for (let s = 0; s < words.length; s += 1100) { const text = words.slice(Math.max(0, s - 120), s + 1100), t = tokens(text), tf = new Map<string, number>(); for (const w of t) tf.set(w, (tf.get(w) ?? 0) + 1); P.push({ docId: d.id, name: d.name, page: i + 1, text, tf, len: t.length }); }
  });
  const q = [...new Set(tokens(query))], avg = P.reduce((s, p) => s + p.len, 0) / (P.length || 1), df = new Map(q.map(w => [w, P.filter(p => p.tf.has(w)).length]));
  return P.map(p => { let s = 0; for (const w of q) { const f = p.tf.get(w); if (!f) continue; const n = df.get(w)!; s += Math.log(1 + (P.length - n + 0.5) / (n + 0.5)) * ((f * 2.2) / (f + 1.2 * (0.25 + 0.75 * (p.len / avg)))); } return { docId: p.docId, name: p.name, page: p.page, text: p.text, score: s }; }).filter(p => p.score > 0).sort((a, b) => b.score - a.score).slice(0, k);
}

const GENERIC = new Set(['malaysia', 'malaysian', 'berhad', 'holdings', 'group', 'corporation', 'bank', 'national', 'public', 'digital', 'industries', 'resources', 'services', 'petronas', 'sime', 'sunway', 'genting', 'hong', 'top', 'press', 'capital', 'kuala', 'lumpur', 'dialog', 'chemicals', 'property', 'properties']);
const ALIAS: Record<string, string> = { tnb: 'TENAGA', celcomdigi: 'CDB', 'telekom malaysia': 'TM', 'public bank': 'PBBANK', 'hong leong bank': 'HLBANK', rhb: 'RHBBANK', 'petronas chemicals': 'PCHEM', 'petronas gas': 'PETGAS', 'petronas dagangan': 'PETDAG', 'press metal': 'PMETAL', 'top glove': 'TOPGLOV', airasia: 'AAGB', 'capital a': 'CAPITALA', 'sd guthrie': 'SDG', 'sime darby property': 'SIMEPROP', 'sunway construction': 'SUNCON', 'sunway healthcare': 'SUNMED', '99 speed mart': '99SMART', 'mr diy': 'MRDIY', 'mr d.i.y': 'MRDIY', 'genting malaysia': 'GENM', 'ytl power': 'YTLPOWR', 'sp setia': 'SPSETIA', 'eco world': 'ECOWLD', 'kuala lumpur kepong': 'KLK', bermaz: 'BAUTO', 'bumi armada': 'ARMADA', westports: 'WPRTS' };
/** Companies named in a question, longest match first so "Sime Darby Property" does not also match "Sime". */
export function findCompanies(q: string, cs: Company[]): Company[] {
  let s = ` ${norm(q)} `; const hit: { c: Company; at: number }[] = [];
  const keys: [string, Company][] = [];
  for (const c of cs) {
    const n = norm(c.name), short = n.replace(/\b(berhad|bhd|holdings|group|corporation|plc)\b/g, '').replace(/\s+/g, ' ').trim();
    keys.push([n, c], [short, c]); if (c.ticker) keys.push([c.ticker.toLowerCase(), c]);
    const w = short.split(' ')[0]; if (w.length > 3 && !GENERIC.has(w)) keys.push([w, c]);
  }
  for (const [a, t] of Object.entries(ALIAS)) { const c = cs.find(x => x.id === t); if (c) keys.push([norm(a), c]); }
  for (const [k, c] of keys.sort((a, b) => b[0].length - a[0].length)) { const i = k.length > 1 ? s.indexOf(` ${k} `) : -1; if (i >= 0) { if (!hit.some(h => h.c.id === c.id)) hit.push({ c, at: i }); s = s.replaceAll(` ${k} `, ` ${'#'.repeat(k.length)} `); } }
  return hit.sort((a, b) => a.at - b.at).map(h => h.c);
}
export function findIndustries(q: string): IndustryId[] {
  const s = norm(q), extra: Partial<Record<IndustryId, RegExp>> = { banking: /\bbanks?\b|lender/, plantation: /palm oil|planter|plantation/, technology: /semiconductor|chip|tech\b|electronics/, utilities: /power|electricity|utilit|data cent/, oilgas: /oil and gas|petro|crude/, telecom: /telco|telecom|5g/, healthcare: /hospital|health/, property: /propert|developer|housing/, construction: /construction|contractor|infrastructure/, automotive: /\bcars?\b|vehicle|automotive|\bev\b/, tourism: /touris|hotel|airline|casino/, consumer: /retail|consumer|food/, logistics: /port\b|ports\b|logistic|shipping/, manufacturing: /glove|manufactur|aluminium/ };
  return INDUSTRIES.filter(i => extra[i.id]?.test(s)).map(i => i.id);
}

export interface PackInput { question: string; companies: Company[]; docs: (DocMeta & { text: string[] })[]; macro?: MacroData; developments: Development[]; risksOf: (c: Company) => Risk[]; notes?: { companyId?: string; text: string; created: string }[]; docBudget?: number }
export function buildPack(p: PackInput): Item[] {
  const out: Item[] = [], n: Record<string, number> = {}, add = (pre: string, x: Omit<Item, 'id'>) => { n[pre] = (n[pre] ?? 0) + 1; out.push({ ...x, id: `${pre}${n[pre]}` }); };
  const many = p.companies.length > 2;
  for (const c of p.companies.slice(0, 5)) {
    const cur = curOf(c), ids = metricsFor(c).map(m => m.id).filter(id => !['receivableDays', 'inventoryDays', 'equity'].includes(id) || !many);
    const row = (per: (typeof c.annual)[0]) => ids.map(id => [id, metric(c, per, id)] as [MetricId, number | null]).filter(x => x[1] !== null).map(([id, x]) => `${metricDef[id].name} ${fmtMetric(x, id, cur)}`).join('; ');
    for (const a of c.annual.slice(0, many ? 3 : 5)) add('F', { kind: 'financials', companyId: c.id, label: `${c.name}, ${a.label}`, text: `${c.name} ${a.label}, year ended ${date(a.end)}, ${a.audit === 'audited' ? 'audited' : 'annual accounts (audit status to be confirmed in the annual report)'}: ${row(a)}`, source: a.source ?? c.source });
    for (const q of c.quarterly.slice(0, many ? 2 : 5)) add('F', { kind: 'financials', companyId: c.id, label: `${c.name}, ${q.label}`, text: `${c.name} ${q.label}, single quarter ended ${date(q.end)}, unaudited: ${row(q)}`, source: q.source ?? c.source });
    for (const per of [c.annual[0], c.quarterly[0]].filter(Boolean)) { const e = explain(c, per); add('A', { kind: 'analysis', companyId: c.id, label: `Profit bridge, ${c.name} ${per.label}`, text: [...e.what, ...e.why].map(s => s.text).join(' '), source: { ...c.source, name: `Calculated by this desk from ${c.source.name}` } }); }
    if (c.segments?.length) add('F', { kind: 'financials', companyId: c.id, label: `${c.name}: segments`, text: c.segments.slice(0, 2).map(s => `${s.title} (${s.periods.slice(0, 2).join(', ')}): ${s.rows.map(r => `${r.name} ${r.values.slice(0, 2).map(v => money(v, cur)).join(' / ')}`).join('; ')}`).join('. '), source: c.source });
    if (c.description) add('F', { kind: 'financials', companyId: c.id, label: `${c.name}: business`, text: c.description.slice(0, 900), source: c.source });
    for (const f of (c.feed ?? []).filter(f => f.text && f.type !== 'Filing').slice(0, 5)) add('N', { kind: 'development', companyId: c.id, label: `${c.name}: ${f.title}`, text: `${date(f.date)}: ${f.text}`, source: { name: f.source, url: f.url, date: f.date, tier: 'reported' } });
    for (const r of p.risksOf(c).slice(0, many ? 4 : 8)) add('R', { kind: 'risk', companyId: c.id, label: r.title, text: `${c.name} risk (${r.evidenceClass}; probability ${r.probability}/5, impact ${r.impact}/5, direction ${r.direction}): ${r.title}. ${r.description}`, source: r.evidence[0]?.source ?? c.source });
    const x = EXPOSURE[c.industry]; add('A', { kind: 'analysis', companyId: c.id, label: `${industryById[c.industry].short}: structural exposure`, text: `Judgement about the industry, not company data. Weaker ringgit: ${x.fxWeak.effect}. ${x.fxWeak.why} Higher rates: ${x.ratesUp.effect}. ${x.ratesUp.why} ${x.commodity.name}: ${x.commodity.effect}. ${x.commodity.why} Government: ${x.government.why}`, source: { name: 'Desk judgement', tier: 'secondary' } });
    const g = dataGaps(c); if (g.length) add('A', { kind: 'analysis', companyId: c.id, label: `${c.name}: data gaps`, text: g.map(y => y.text).join(' '), source: { name: 'Data checks by this desk', tier: 'secondary' } });
  }
  const inds = [...new Set([...p.companies.map(c => c.industry), ...findIndustries(p.question)])];
  for (const i of inds.slice(0, 3)) { const b = industryById[i]; add('I', { kind: 'industry', label: `${b.name} brief`, text: `${b.overview} ${b.landscape} ${b.regulation} Challenges: ${b.challenges.join('; ')}. Opportunities: ${b.opportunities.join('; ')}. Threats: ${b.threats.join('; ')}. Comparability: ${b.metricNote}`, source: { name: 'Industry brief drafted with AI, 23 Dec 2026', tier: 'secondary' } }); }
  const qt = new Set(tokens(p.question));
  const devs = p.developments.map(d => ({ d, s: (d.companies?.some(x => p.companies.some(c => c.id === x)) ? 4 : 0) + (d.industries.some(x => inds.includes(x.id)) ? 2 : 0) + tokens(`${d.title} ${d.summary}`).filter(t => qt.has(t)).length })).filter(x => x.s >= 2).sort((a, b) => b.s - a.s).slice(0, 7);
  for (const { d } of devs) add('N', { kind: 'development', label: d.title, text: `${date(d.date)} (${d.evidence}): ${d.summary} Affected companies tracked: ${d.companies?.join(', ') || 'not listed'}. Desk interpretation: ${d.implication}`, source: d.sources[0] });
  if (p.macro) for (const id of ['gdp', 'cpi', 'opr', 'fx_usd', 'exports_yoy', 'unemployment', 'retail', 'fdi', ...inds.flatMap(i => [industryById[i].growth, ...industryById[i].drivers])]) {
    const s = id ? p.macro.series[id] : undefined; if (!s || out.some(o => o.kind === 'macro' && o.label === s.name)) continue;
    const L = s.points.slice(s.freq === 'daily' ? -1 : -4), yr = s.freq === 'daily' ? s.points.at(-250) : undefined;
    add('M', { kind: 'macro', label: s.name, text: `${s.name} (${s.unit}): ${L.map(([d, v]) => `${periodOf(d, s.freq)} ${v}`).join(', ')}${yr ? `; about a year earlier ${yr[1]} (${date(yr[0])})` : ''}.${s.note ? ` ${s.note}` : ''}`, source: s.source });
  }
  let budget = p.docBudget ?? 14;
  for (const h of searchPassages(p.docs.map(d => ({ id: d.id, name: d.name, pages: d.text })), `${p.question} ${/outlook|strategy|risk|differ/i.test(p.question) ? 'outlook strategy risk prospects performance' : ''}`, 40)) { if (budget-- <= 0) break; add('D', { kind: 'document', docId: h.docId, page: h.page, label: `${h.name}, p. ${h.page}`, text: h.text, source: { name: h.name, tier: 'user' } }); }
  for (const x of (p.notes ?? []).filter(x => !x.companyId || p.companies.some(c => c.id === x.companyId)).slice(0, 4)) add('U', { kind: 'note', label: 'Your research note', text: x.text.slice(0, 600), source: { name: 'Your note', date: x.created.slice(0, 10), tier: 'user' } });
  return out;
}
export const packText = (items: Item[]) => items.map(i => `[${i.id}] (${i.kind}; source: ${i.source.name}${i.source.date ? `, ${i.source.date}` : ''}) ${i.text}`).join('\n');
export const citedIds = (s: string) => [...new Set([...s.matchAll(/\[((?:[A-Z]\d+)(?:\s*[,;]\s*[A-Z]\d+)*)\]/g)].flatMap(m => m[1].split(/\s*[,;]\s*/)))];
