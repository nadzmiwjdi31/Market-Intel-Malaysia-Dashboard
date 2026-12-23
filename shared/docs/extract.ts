// Rule-based document reading. Works without an AI model, and every finding points to the page it came from.
import type { Company, DocAnalysis, DocFigure, DocFinding, DocSection, LineItem } from '../types.ts';

export interface Sentence { text: string; page: number; pos: number }
const clean = (s: string) => s.replace(/\u00ad/g, '').replace(/[ \t\u00a0]+/g, ' ').trim();
export const norm = (s: string) => s.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[^a-z0-9.%]+/g, ' ').trim();

export function sentences(pages: string[]): Sentence[] {
  const out: Sentence[] = [];
  pages.forEach((p, i) => {
    // Join wrapped lines but keep blank lines, headings and table rows apart.
    const blocks = p.split(/\n\s*\n/).flatMap(b => { const L = b.split('\n').map(clean).filter(Boolean); const r: string[] = []; for (const l of L) { const prev = r.at(-1); if (prev && !/[.!?:;]$/.test(prev) && prev.length > 45 && !isTable(l) && !isTable(prev)) r[r.length - 1] = `${prev} ${l}`; else r.push(l); } return r; });
    for (const b of blocks) { if (isTable(b)) continue; for (const s of b.split(/(?<=[.!?])\s+(?=[A-Z“"(•])/)) { const t = clean(s.replace(/^[•▪●\-–*\d.)(ivx]{1,5}\s+/, '')); if (t.length >= 40 && t.length <= 700 && /[a-z]{3}/.test(t) && t.split(' ').length > 6) out.push({ text: t, page: i + 1, pos: out.length }); } }
  });
  return out;
}
const isTable = (l: string) => { const d = l.match(/\(?-?\d[\d,.]*\)?/g)?.length ?? 0, w = l.match(/[A-Za-z]{2,}/g)?.length ?? 0; return d >= 2 && d >= w / 3 && w < 14; };

const K: Record<Exclude<DocSection, 'figures' | 'changes'>, [RegExp, number][]> = {
  summary: [[/\b(revenue|turnover|profit|earnings|ebitda|patami)\b/i, 2], [/\b(increase[ds]?|decrease[ds]?|grew|rose|fell|declined|improved|lower|higher)\b/i, 1.5], [/\b(financial year|quarter|period under review|compared (to|with)|corresponding)\b/i, 1.5], [/(RM|%)\s?\d|\d\s?(%|million|billion)/i, 1.5], [/\b(mainly|primarily|due to|attributable to|driven by|as a result of)\b/i, 1.5]],
  outlook: [[/\b(outlook|prospects?|going forward|moving forward|looking ahead)\b/i, 3], [/\b(expects?|expected|anticipates?|remains? (cautious|optimistic|confident|positive|resilient)|barring unforeseen|foresees?|poised)\b/i, 2.5], [/\b(next|coming|remaining) (financial )?(year|quarter|months)\b/i, 1.5], [/\b(the (group|board|directors|management))\b/i, 1]],
  segments: [[/\b(segment|division|business unit)s?\b/i, 3], [/\b(revenue|profit|ebit|contribution|recorded|reported|registered)\b/i, 1.5], [/\d+(\.\d+)?%|\bRM\s?\d/i, 1.5], [/\b(domestic|overseas|international|property|construction|plantation|retail|manufacturing|services|energy|banking|insurance)\b/i, 0.7]],
  strategy: [[/\b(strateg(y|ic|ies)|priorit(y|ies)|transformation|roadmap|blueprint|focus(es|ed|ing)? on)\b/i, 2.5], [/\b(will|aims?|plans?|intends?|target(s|ing)?|commit(ted|ment)|pursue|strengthen|expand)\b/i, 1.5], [/\b20(2[6-9]|3\d|4\d|50)\b/, 1]],
  capital: [[/\b(capital expenditure|capex|capital commitments?|acquisitions?|acquired|disposal|disposed|investments? of|dividend|share buy-?back|sukuk|bonds?|rights issue|private placement|proceeds)\b/i, 2.5], [/\bRM\s?[\d.,]+|\b[\d.,]+\s?(million|billion|sen)\b/i, 2], [/\b(completed|approved|declared|proposed|allocated|issued)\b/i, 1]],
  governance: [[/\b(independent (non-executive )?directors?|audit committee|nomination|remuneration|related part(y|ies)|conflict of interest|whistle-?blow|anti-?(bribery|corruption)|internal (audit|control)|resign(ed|ation)|appoint(ed|ment)|MCCG|corporate governance)\b/i, 2.5], [/\b(board|chairman|chief executive|auditors?|qualified|emphasis of matter|key audit matters?)\b/i, 1.2]],
  operations: [[/\b(challeng(e|es|ing)|disruptions?|delay(s|ed)?|shortages?|shutdown|outage|downtime|overruns?|bottlenecks?|inflation|cost pressures?|supply chain|labour|utili[sz]ation)\b/i, 2.5], [/\b(production|plants?|projects?|operations?|raw materials?|logistics|capacity|maintenance)\b/i, 1.2]],
  risks: [[/\brisks?\b/i, 2.2], [/\b(exposed? to|exposure|adverse(ly)?|uncertaint(y|ies)|volatil(e|ity)|materially|contingent liabilit(y|ies)|litigation|default|impairment|going concern|breach|covenant)\b/i, 2], [/\b(credit|liquidity|currency|foreign exchange|interest rate|cyber|climate|regulatory|geopolitical|tariffs?)\b/i, 1.2]],
};
const NOISE = /\b(this (report|presentation) (is|has been) prepared|forward-looking statements?|table of contents|all rights reserved|annual general meeting will be held|notice is hereby)\b/i;
const jaccard = (a: Set<string>, b: Set<string>) => { let i = 0; for (const x of a) if (b.has(x)) i++; return i / (a.size + b.size - i || 1); };
const bag = (s: string) => new Set(norm(s).split(' ').filter(w => w.length > 3));

function pick(ss: Sentence[], rules: [RegExp, number][], n: number, min = 4): Sentence[] {
  const total = ss.at(-1)?.pos || 1;
  const scored = ss.map(s => { let v = 0, hit = 0; for (const [r, w] of rules) if (r.test(s.text)) { v += w; hit++; } if (hit < 2 || NOISE.test(s.text)) return { s, v: 0 }; if (s.text.length > 420) v -= 1; return { s, v: v - (s.pos / total) * 0.4 }; }).filter(x => x.v >= min).sort((x, y) => y.v - x.v);
  const out: { s: Sentence; b: Set<string> }[] = [];
  for (const { s } of scored) { const b = bag(s.text); if (out.every(o => jaccard(o.b, b) < 0.55)) out.push({ s, b }); if (out.length >= n) break; }
  return out.map(o => o.s).sort((x, y) => x.pos - y.pos);
}

const FIG: [LineItem | null, string, RegExp][] = [
  ['revenue', 'Revenue', /^(total )?(group )?(revenue|turnover)\b(?!.*\b(from|growth|by)\b)/i], ['grossProfit', 'Gross profit', /^gross profit\b/i],
  ['operatingIncome', 'Operating profit', /^(operating profit|profit from operations|results from operating activities)\b/i], ['ebitda', 'EBITDA', /^(adjusted )?ebitda\b(?! margin)/i],
  ['interestExpense', 'Finance costs', /^finance costs?\b/i], ['pretax', 'Profit before tax', /^(\(?loss\)?\/?)?profit(\/\(loss\))? before (tax|taxation)( and zakat)?\b/i], ['tax', 'Tax expense', /^(income )?tax(ation)?( expense)?( and zakat)?\b(?!.*(payable|recoverable|asset|liabilit|paid))/i],
  ['netIncome', 'Profit attributable to owners', /^((net )?profit attributable to|owners of the (company|parent)|equity holders of the (company|bank|parent)|patami)\b/i], ['eps', 'Earnings per share (sen)', /^(basic )?(earnings|\(loss\)\/earnings) per (ordinary )?share\b|^- basic\b/i],
  ['ocf', 'Net cash from operating activities', /^net cash (flows? )?(generated |inflow |used |from |\(used in\)|\/)*.*operating activities\b/i], ['capex', 'Purchase of property, plant and equipment', /^(purchase|acquisition|additions?) (of|to) property, plant and equipment\b/i],
  ['assets', 'Total assets', /^total assets\b/i], ['currentAssets', 'Total current assets', /^total current assets\b/i], ['currentLiabilities', 'Total current liabilities', /^total current liabilities\b/i], ['liabilities', 'Total liabilities', /^total liabilities\b(?! and)/i], ['equity', 'Total equity', /^total equity\b(?! and)/i],
  ['receivables', 'Trade receivables', /^trade (and other )?receivables\b/i], ['inventory', 'Inventories', /^inventor(y|ies)\b/i], ['cash', 'Cash and bank balances', /^(cash and (cash equivalents|bank balances)|deposits, cash and bank balances)\b/i], [null, 'Dividend per share (sen)', /^(net )?dividends? per (ordinary )?share\b/i],
];
export function unitOf(text: string): { k: number; label: string } {
  if (/RM\s?['’`]?\s?000|RM\s?thousand|\(in thousands/i.test(text)) return { k: 1e3, label: "RM'000" };
  if (/RM\s?['’`]?\s?(million|mil\b|mn\b|m\b)|\(RM million\)/i.test(text)) return { k: 1e6, label: 'RM million' };
  if (/RM\s?(billion|bn\b)/i.test(text)) return { k: 1e9, label: 'RM billion' };
  return { k: 1, label: 'as printed' };
}
const parseNum = (s: string) => { const neg = /^\(.*\)$|^-/.test(s.trim()); const x = Number.parseFloat(s.replace(/[(),\s-]/g, '')); return Number.isFinite(x) ? (neg ? -x : x) : null; };

export function figures(pages: string[]): DocFigure[] {
  const out: DocFigure[] = [], seen = new Set<string>(); let last = { k: 1, label: 'as printed' };
  pages.forEach((p, i) => {
    const u = unitOf(p); if (u.k !== 1) last = u;
    const use = u.k !== 1 ? u : last;
    for (const raw of p.split('\n')) {
      const line = clean(raw); if (line.length < 8 || line.length > 260) continue;
      for (const [item, name, re] of FIG) {
        if (seen.has(name)) continue; const m = re.exec(line); if (!m) continue;
        const rest = line.slice(m[0].length), nums = rest.match(/\(?-?\d{1,3}(?:,\d{3})+(?:\.\d+)?\)?|\(?-?\d+\.\d+\)?|\(?-?\d{2,}\)?/g) ?? [];
        const vals = nums.map(parseNum).filter((x): x is number => x !== null).filter((x, j) => !(j === 0 && nums.length > 2 && Number.isInteger(x) && Math.abs(x) < 60) && !(x >= 1990 && x <= 2060 && Number.isInteger(x) && !nums[j].includes(',')));
        if (!vals.length || rest.match(/[A-Za-z]{3,}/g)?.length! > 6) continue;
        const share = /sen/.test(name); if (share && Math.abs(vals[0]) > 5000) continue;
        const k = share ? 1 : use.k;
        out.push({ metric: name, item: item ?? undefined, value: vals[0] * k, prior: vals.length > 1 ? vals[1] * k : null, unit: share ? 'sen' : use.label, page: i + 1, line });
        seen.add(name); break;
      }
    }
  });
  return out;
}

const OPT = /\b(strong|robust|resilient|record|exceptional|outstanding|optimistic|confident|remarkable|solid|positive|significant growth|well[- ]positioned|encouraging|unprecedented|sustainable growth)\b/gi;
const CAUTION = /\b(challeng\w+|cautious|uncertain\w*|decline[ds]?|weak\w*|loss(es)?|lower|difficult|headwinds?|adverse\w*|impair\w+|subdued|soft\w*)\b/gi;
const BURIED: [string, RegExp, 'high' | 'medium', string][] = [
  ['Going concern', /material uncertaint(y|ies).{0,80}(going concern|ability to continue)|ability to continue as a going concern/i, 'high', 'Wording on the ability to keep operating'],
  ['Audit opinion', /\b(qualified opinion|disclaimer of opinion|adverse opinion|basis for qualified|emphasis of matter)\b/i, 'high', 'The auditor departs from, or adds to, a clean opinion'],
  ['Restatement', /\b(restate(d|ment)|prior (year|period) (adjustment|error)s?)\b/i, 'medium', 'Earlier figures were changed'],
  ['Covenant', /\b(breach(ed)?|waiver|non-?compliance)\b.{0,80}\bcovenants?\b|\bcovenants?\b.{0,80}\b(breach(ed)?|waiver)\b/i, 'high', 'Loan terms were breached or waived'],
  ['Litigation', /\b(writ of summons|statement of claim|arbitration|high court|court of appeal|legal proceedings|material litigation)\b/i, 'medium', 'Legal proceedings are disclosed'],
  ['Investigation', /\b(MACC|investigat(ion|ed|ing) by|securities commission.{0,40}(investigat|reprimand|enforcement)|public reprimand)\b/i, 'high', 'A regulator or agency is involved'],
  ['Related parties', /\b(recurrent )?related[- ]party transactions?\b.{0,120}(RM|\d)/i, 'medium', 'Dealings with connected parties'],
  ['Impairment', /\bimpairment (loss(es)?|of (goodwill|investment|property|receivables))\b.{0,100}(RM|\d)/i, 'medium', 'Asset values were written down'],
  ['Contingent liability', /\b(contingent liabilit(y|ies)|corporate guarantees?|bank guarantees?)\b.{0,120}(RM|\d)/i, 'medium', 'Possible obligations that are not on the balance sheet'],
  ['Auditor change', /\b(resignation|removal|change|replacement) of (the )?(external )?auditors?\b/i, 'high', 'The external auditor changed'],
  ['Customer concentration', /\b(major|single|largest) customers?\b.{0,100}\d+(\.\d+)?\s?%/i, 'medium', 'Revenue depends on few customers'],
  ['Events after the period', /\b(subsequent events?|events? (after|subsequent to) the (reporting|balance sheet))\b/i, 'medium', 'Something happened after the accounts closed'],
];
const F = (o: Omit<DocFinding, 'id'>, i: number): DocFinding => ({ id: `r${i}`, ...o });

export function critical(pages: string[], ss: Sentence[], figs: DocFigure[], company?: Company): DocFinding[] {
  const out: DocFinding[] = [], n = pages.length, push = (o: Omit<DocFinding, 'id'>) => out.push(F(o, out.length));
  const fig = (k: LineItem) => figs.find(f => f.item === k), chg = (f?: DocFigure) => (f && f.prior ? ((f.value - f.prior) / Math.abs(f.prior)) * 100 : null);
  const show = (f: DocFigure) => `${f.metric} ${fmtFig(f.value, f.unit)}${f.prior != null ? ` against ${fmtFig(f.prior, f.unit)}` : ''} (p. ${f.page})`;
  const profit = fig('netIncome') ?? fig('pretax'), pc = chg(profit), rc = chg(fig('revenue'));
  const claims = ss.filter(s => /\b(strong|robust|resilient|record|commendable|solid|improved|exceptional)\b.{0,60}\b(performance|results?|growth|earnings|profit|year|quarter)\b/i.test(s.text) && !/\b(not|despite|although|industry|economy|gdp|global|demand)\b/i.test(s.text));
  if (pc !== null && pc < -5 && claims[0]) push({ kind: 'Contradiction', severity: pc < -20 ? 'high' : 'medium', text: `Management describes performance in positive terms, but the accounts show ${show(profit!)}, a fall of ${Math.abs(pc).toFixed(0)}%.`, page: claims[0].page, quote: claims[0].text, verified: true, evidenceClass: 'interpretation' });
  if (rc !== null && rc < -5 && claims[1]) push({ kind: 'Contradiction', severity: 'medium', text: `Positive wording sits beside falling revenue: ${show(fig('revenue')!)}.`, page: claims[1].page, quote: claims[1].text, verified: true, evidenceClass: 'interpretation' });
  const proj = ss.filter(s => /\b(expects?|anticipates?|confident|will|poised|on track|forecast|targets?)\b/i.test(s.text) && /\b(significant(ly)?|double|record|strong(er)?|robust|substantial(ly)?|exceed|surpass)\b/i.test(s.text) && !/\b(barring|subject to|risk|uncertain|challeng|cautious)\b/i.test(s.text) && /\b(revenue|profit|earnings|growth|performance|demand|sales|results?)\b/i.test(s.text)).slice(0, 2);
  for (const s of proj) push({ kind: 'Optimistic projection', severity: (pc ?? 0) < 0 ? 'high' : 'medium', text: `A forward-looking claim is made without stating conditions or evidence${(pc ?? 0) < 0 ? ', and profit is currently falling' : ''}.`, page: s.page, quote: s.text, verified: true, evidenceClass: 'interpretation' });
  const all = pages.join(' '), o = all.match(OPT)?.length ?? 0, c = all.match(CAUTION)?.length ?? 0;
  if (o + c > 25 && o > c * 2.5) push({ kind: 'Tone', severity: 'low', text: `Positive words outnumber cautious ones by ${(o / Math.max(c, 1)).toFixed(1)} to 1 (${o} against ${c}). Read claims against the statements.`, page: null, evidenceClass: 'interpretation' });
  const rev = fig('revenue'), rec = fig('receivables'), inv = fig('inventory'), ocf = fig('ocf');
  if (ocf && profit && profit.value > 0 && ocf.value < 0) push({ kind: 'Accounting red flag', severity: 'high', text: `Profit was reported but operations used cash: ${show(profit)}; ${show(ocf)}.`, page: ocf.page, quote: ocf.line, verified: true, evidenceClass: 'interpretation' });
  else if (ocf && profit && profit.value > 0 && ocf.value < profit.value * 0.5) push({ kind: 'Accounting red flag', severity: 'medium', text: `Operating cash was less than half of profit: ${show(ocf)}; ${show(profit)}.`, page: ocf.page, quote: ocf.line, verified: true, evidenceClass: 'interpretation' });
  if (rec && rev && chg(rec)! > (rc ?? 0) + 20) push({ kind: 'Accounting red flag', severity: 'medium', text: `Receivables grew ${chg(rec)!.toFixed(0)}% while revenue changed ${(rc ?? 0).toFixed(0)}%. Comparison dates may differ between the balance sheet and the income statement in quarterly reports.`, page: rec.page, quote: rec.line, verified: true, evidenceClass: 'interpretation' });
  if (inv && rev && chg(inv)! > (rc ?? 0) + 25) push({ kind: 'Weak indicator', severity: 'medium', text: `Inventories grew ${chg(inv)!.toFixed(0)}% while revenue changed ${(rc ?? 0).toFixed(0)}%.`, page: inv.page, quote: inv.line, verified: true, evidenceClass: 'interpretation' });
  const ca = fig('currentAssets'), cl = fig('currentLiabilities');
  if (ca && cl && ca.value < cl.value) push({ kind: 'Weak indicator', severity: 'medium', text: `Current liabilities exceed current assets: ${show(cl)}; ${show(ca)}.`, page: cl.page, quote: cl.line, verified: true, evidenceClass: 'confirmed' });
  for (const k of ['interestExpense', 'capex', 'tax'] as LineItem[]) { const f = fig(k), x = chg(f); if (f && x !== null && Math.abs(x) > 40) { const explained = ss.find(s => new RegExp(k === 'interestExpense' ? 'finance costs?|interest expense' : k === 'capex' ? 'capital expenditure|property, plant' : 'effective tax|tax expense', 'i').test(s.text) && /\b(due to|because|mainly|attribut|result of|owing)\b/i.test(s.text)); push({ kind: explained ? 'Change in expenditure' : 'Unexplained change', severity: explained ? 'low' : 'medium', text: explained ? `${show(f)}, a change of ${x.toFixed(0)}%. An explanation appears on p. ${explained.page}.` : `${show(f)}, a change of ${x.toFixed(0)}%. No sentence explaining it was found.`, page: f.page, quote: f.line, verified: true, evidenceClass: 'interpretation' }); } }
  if (profit && ((profit.prior ?? 0) > 0) && profit.value < 0) push({ kind: 'Weak indicator', severity: 'high', text: `Profit turned to loss: ${show(profit)}.`, page: profit.page, quote: profit.line, verified: true, evidenceClass: 'confirmed' });
  for (const [kind, re, sev, why] of BURIED) {
    const hits = ss.filter(s => re.test(s.text) && !/\b(no|not|nil|none|without)\b.{0,50}\b(material litigation|contingent|breach|restate|subsequent|going concern|qualified)/i.test(s.text) && !/\bdid not\b|\bnot aware\b|\bthere (were|was|are|is) no\b/i.test(s.text));
    if (!hits.length) continue; const h = hits[0], late = n > 20 && h.page > n * 0.5;
    push({ kind: `${late ? 'Buried: ' : ''}${kind}`, severity: sev, text: `${why}.${late ? ` It first appears on page ${h.page} of ${n}.` : ''}${hits.length > 1 ? ` Mentioned in ${hits.length} sentences.` : ''}`, page: h.page, quote: h.text, verified: true, evidenceClass: 'confirmed' });
  }
  if (company) {
    for (const f of figs) {
      if (!f.item || !['revenue', 'netIncome', 'pretax', 'assets'].includes(f.item) || f.unit === 'as printed') continue;
      const list = [...company.annual, ...company.quarterly].map(p => ({ p, x: p.v[f.item!] })).filter((v): v is { p: typeof v.p; x: number } => v.x != null && v.x !== 0);
      const near = list.map(v => ({ ...v, d: Math.abs(f.value / v.x - 1) })).sort((x, y) => x.d - y.d)[0];
      if (near && near.d > 0.005 && near.d < 0.08) push({ kind: 'Source conflict', severity: 'low', text: `${f.metric} in this document is ${fmtFig(f.value, f.unit)}. The nearest figure held for ${company.name} is ${fmtFig(near.x, f.unit)} for ${near.p.label}, a difference of ${(near.d * 100).toFixed(1)}%. Definitions may differ, or one source was restated.`, page: f.page, quote: f.line, verified: true, evidenceClass: 'interpretation' });
    }
  }
  const rank = { high: 0, medium: 1, low: 2 }; return out.sort((x, y) => rank[x.severity ?? 'low'] - rank[y.severity ?? 'low']).map((f, i) => ({ ...f, id: `r${i}` }));
}
export function fmtFig(x: number, unit: string): string {
  if (unit === 'sen') return `${x.toFixed(2)} sen`;
  if (unit === 'as printed') return x.toLocaleString('en-MY');
  const a = Math.abs(x), s = x < 0 ? '-' : ''; return a >= 1e9 ? `${s}RM${(a / 1e9).toFixed(2)} bn` : a >= 1e6 ? `${s}RM${(a / 1e6).toFixed(1)} m` : `${s}RM${a.toLocaleString('en-MY')}`;
}

export function diffDocs(cur: string[], prev: string[], prevName: string): DocFinding[] {
  const out: DocFinding[] = [], push = (o: Omit<DocFinding, 'id'>) => out.push({ id: `c${out.length}`, ...o });
  const a = sentences(cur), b = sentences(prev), fa = figures(cur), fb = figures(prev);
  for (const f of fa) { const g = fb.find(x => x.metric === f.metric); if (g && g.value && f.unit !== 'as printed' && g.unit !== 'as printed') { const x = ((f.value - g.value) / Math.abs(g.value)) * 100; if (Math.abs(x) >= 10) push({ kind: 'Figure', text: `${f.metric} is ${fmtFig(f.value, f.unit)} here and ${fmtFig(g.value, g.unit)} in ${prevName} (p. ${g.page}): ${x > 0 ? '+' : ''}${x.toFixed(0)}%. Check that both cover the same length of period.`, page: f.page, quote: f.line, verified: true, evidenceClass: 'confirmed' }); } }
  const risk = (ss: Sentence[]) => ss.filter(s => K.risks.filter(([r]) => r.test(s.text)).length >= 2).slice(0, 400).map(s => ({ s, b: bag(s.text) }));
  const ra = risk(a), rb = risk(b);
  ra.filter(x => rb.every(y => jaccard(x.b, y.b) < 0.35)).slice(0, 6).forEach(x => push({ kind: 'New risk wording', severity: 'medium', text: `No similar risk wording was found in ${prevName}.`, page: x.s.page, quote: x.s.text, verified: true, evidenceClass: 'interpretation' }));
  rb.filter(x => ra.every(y => jaccard(x.b, y.b) < 0.35)).slice(0, 4).forEach(x => push({ kind: 'Dropped risk wording', severity: 'medium', text: `This wording was on p. ${x.s.page} of ${prevName} and has no close match here: “${x.s.text}”`, page: null, evidenceClass: 'interpretation' }));
  return out;
}

export function analyse(pages: string[], opt: { company?: Company; previous?: { name: string; pages: string[] } } = {}): DocAnalysis {
  const ss = sentences(pages), figs = figures(pages), sections: DocAnalysis['sections'] = {};
  let i = 0; const wrap = (s: Sentence): DocFinding => ({ id: `s${i++}`, text: s.text, page: s.page, quote: s.text, verified: true, evidenceClass: 'confirmed' });
  for (const k of Object.keys(K) as (keyof typeof K)[]) sections[k] = pick(ss, K[k], k === 'summary' ? 6 : 5, k === 'operations' || k === 'governance' ? 3.2 : 4).map(wrap);
  if (opt.previous) sections.changes = diffDocs(pages, opt.previous.pages, opt.previous.name);
  return { engine: 'rules', created: new Date().toISOString(), coverage: `All ${pages.length} pages read by rules (${ss.length.toLocaleString()} sentences). Sections quote the document; they do not paraphrase it.`, sections, figures: figs, critical: critical(pages, ss, figs, opt.company) };
}

const TYPES: [string, RegExp][] = [['Credit rating report', /\b(RAM Ratings?|MARC Ratings?|rating (rationale|action)|reaffirm(s|ed) .{0,40}rating)\b/i], ['Quarterly financial statement', /\b(interim financial (report|statements)|quarterly report|condensed consolidated|unaudited)\b/i], ['Integrated report', /\bintegrated (annual )?report\b/i], ['Sustainability report', /\bsustainability (report|statement)\b/i], ['Annual report', /\bannual report\b/i], ['Investor presentation', /\b(analyst briefing|investor (presentation|briefing)|results (briefing|presentation))\b/i], ['Bursa announcement', /\b(general announcement|bursa malaysia securities berhad|announcement reference)\b/i], ['Government publication', /\b(ministry of|kementerian|bank negara malaysia|department of statistics|economic outlook|budget 20\d\d)\b/i]];
export function classify(pages: string[], name: string): { type: string; period?: string } {
  const head = `${name} ${pages.slice(0, 3).join(' ')}`.slice(0, 9000);
  const type = TYPES.find(([, r]) => r.test(name.replace(/[_-]+/g, ' ')))?.[0] ?? TYPES.find(([, r]) => r.test(head))?.[0] ?? 'Industry research paper';
  const q = /\b([1-4])Q\s?(?:FY)?\s?'?(\d{2,4})\b|\bQ([1-4])\s?(?:FY)?\s?(20\d\d)\b/i.exec(head), end = /\b(?:year|quarter|period|months?)\s+ended\s+(\d{1,2}\s+[A-Za-z]+\s+20\d\d)/i.exec(head), y = /\b(?:annual report|integrated report|sustainability report)\D{0,20}(20\d\d)/i.exec(head) ?? /\b(20[12]\d)\b/.exec(name);
  return { type, period: q ? `Q${q[1] ?? q[3]} ${(q[2] ?? q[4]).padStart(4, '20')}` : end ? `Period ended ${end[1]}` : y ? y[1] : undefined };
}
export function matchCompany(pages: string[], name: string, cs: Pick<Company, 'id' | 'name' | 'ticker'>[]): string | undefined {
  const head = norm(`${name} ${pages.slice(0, 4).join(' ')}`), full = (c: { name: string }) => norm(c.name).replace(/\b(berhad|bhd|holdings|group|corporation)\b/g, '').replace(/\s+/g, ' ').trim();
  return cs.map(c => ({ c, k: full(c), n: head.split(norm(c.name)).length - 1 })).map(x => ({ ...x, s: x.n * 10 + (x.k.length > 4 ? head.split(x.k).length - 1 : 0) + (x.c.ticker && norm(name).split(' ').includes(x.c.ticker.toLowerCase()) ? 8 : 0) })).filter(x => x.s > 1).sort((x, y) => y.s - x.s)[0]?.c.id;
}
/** True when the quoted words are really on the cited page (tolerant of spacing and punctuation). */
export function verifyQuote(pages: string[], page: number | null, quote?: string): boolean {
  if (!quote || !page || !pages[page - 1]) return false;
  const q = norm(quote), at = (i: number) => norm(pages[i] ?? ''); if (q.length < 12) return false;
  return at(page - 1).includes(q) || `${at(page - 1)} ${at(page)}`.includes(q);
}
