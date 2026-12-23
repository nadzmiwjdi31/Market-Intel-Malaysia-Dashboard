import type { Company, Risk, Settings } from '../../shared/types.ts';
import { curOf, date } from '../../shared/format.ts';
import { assess, dataGaps } from '../../shared/analysis/assess.ts';
import { explain } from '../../shared/analysis/drivers.ts';
import { fmtMetric, metric, metricsFor } from '../../shared/analysis/metrics.ts';
import { ragOf } from '../../shared/analysis/risk.ts';
import type { Report } from './export.ts';
import type { Note } from './desk.tsx';

const CLS = { confirmed: 'Confirmed', reported: 'Reported', interpretation: 'Interpretation', ai: 'AI-generated' };
export function companyReport(c: Company, risks: Risk[], s: Settings, notes: Note[]): Report {
  const p = c.quarterly[0] ?? c.annual[0], e = p && explain(c, p), fin = (list: Company['annual']) => ({ head: ['Measure', ...list.map(x => x.label)], rows: metricsFor(c).map(m => [m.name, ...list.map(x => fmtMetric(metric(c, x, m.id), m.id, curOf(c)))]).filter(r => r.slice(1).some(x => x !== '–')) });
  return { title: c.name, subtitle: `Company research, ${date(new Date().toISOString())}. Source: ${c.source.name}, retrieved ${date(c.source.retrieved)}.`, sections: [
    { heading: 'Assessment by dimension', table: { head: ['Dimension', 'Rating', 'Reason'], rows: assess(c).map(d => [d.name, d.rag, d.text]) } },
    ...(e ? [{ heading: `What changed in ${p.label}`, bullets: [...e.what, ...e.why, ...e.so].map(x => `[${CLS[x.cls]}] ${x.text}`) }] : []),
    ...(c.annual.length ? [{ heading: 'Annual figures', table: fin(c.annual.slice(0, 5)) }] : []), ...(c.quarterly.length ? [{ heading: 'Quarterly figures (unaudited)', table: fin(c.quarterly.slice(0, 5)) }] : []),
    { heading: 'Risks', table: { head: ['Risk', 'Severity', 'P x I', 'Direction', 'Basis', 'Evidence'], rows: risks.map(r => [r.title, ragOf(r, s), `${r.probability} x ${r.impact}`, r.direction, CLS[r.evidenceClass], r.evidence.map(x => `${x.text}${x.period ? ` (${x.period})` : ''}`).join('; ')]) } },
    ...(notes.length ? [{ heading: 'Research notes', bullets: notes.map(n => `${date(n.updated)}: ${n.title}. ${n.text.replace(/[#*]/g, '')}`) }] : []), { heading: 'Limits of this data', bullets: dataGaps(c).map(g => g.text) },
  ] };
}
