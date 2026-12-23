import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { Company } from '../shared/types.ts';
import { analyse, classify, diffDocs, figures, matchCompany, unitOf, verifyQuote } from '../shared/docs/extract.ts';
import { buildPack, citedIds, findCompanies, searchPassages } from '../shared/research/evidence.ts';
import { intentOf, offlineAnswer } from '../shared/research/offline.ts';
import { ANSWER_HEADINGS } from '../shared/research/prompt.ts';
import { DEVELOPMENTS } from '../shared/research/developments.ts';
import { assessRisks } from '../shared/analysis/risk.ts';
import { CURRENT, PREVIOUS } from './fixtures/report.ts';

const read = (f: string) => JSON.parse(readFileSync(new URL(`../public/data/${f}`, import.meta.url), 'utf8')), cs: Company[] = read('companies.json').companies, macro = read('macro.json'), risksOf = (c: Company) => assessRisks(c, { macro, developments: DEVELOPMENTS });

test('figures are read with units, signs, comparatives and pages', () => {
  const f = figures(CURRENT), g = (m: string) => f.find(x => x.metric.startsWith(m))!; assert.deepEqual([g('Revenue').value, g('Revenue').prior, g('Revenue').page], [412_350_000, 498_120_000, 1]); assert.equal(g('Finance costs').value, -18_900_000); assert.equal(g('Profit attributable').value, 8_900_000); assert.equal(g('Net cash from operating').value, -57_300_000); assert.equal(g('Net cash from operating').page, 2); assert.equal(g('Earnings per share').value, 1.48);
  assert.equal(unitOf('RM million').k, 1e6); assert.equal(unitOf("RM'000").k, 1e3); assert.equal(unitOf('nothing').k, 1);
});
test('critical reading finds each planted problem, with a page and a verbatim quote', () => {
  const a = analyse(CURRENT), kinds = a.critical.map(c => c.kind), all = JSON.stringify(a.critical);
  for (const k of ['Contradiction', 'Optimistic projection', 'Accounting red flag', 'Weak indicator', 'Unexplained change', 'Covenant', 'Litigation', 'Customer concentration', 'Related parties']) assert.ok(kinds.some(x => x!.includes(k)), `${k} missing from ${kinds}`);
  assert.match(all, /operations used cash/); for (const c of a.critical) if (c.page) assert.ok(verifyQuote(CURRENT, c.page, c.quote), `${c.kind}: ${c.quote}`);
});
test('sections quote the document and cite pages', () => { const s = analyse(CURRENT).sections; for (const k of ['summary', 'outlook', 'segments', 'strategy', 'capital', 'operations', 'risks'] as const) assert.ok(s[k]?.length, k); assert.ok(s.outlook!.some(f => /expects significantly stronger/.test(f.text) && f.page === 3)); });
test('a clean statement is not flagged', () => { const c = analyse([`Interim report\n\nRM'000   2026   2025\nRevenue   110,000   100,000\nOwners of the Company   11,000   10,000\nNet cash generated from operating activities   14,000   12,000\n\nThere was no material litigation pending as at the date of this report and no subsequent events.\nRevenue increased by 10% mainly due to higher sales volume in the domestic market.`]).critical; assert.deepEqual(c, []); });
test('comparison reports changed figures, new risks and dropped risks', () => { const d = diffDocs(CURRENT, PREVIOUS, 'Q3 2025'); assert.ok(d.some(x => x.kind === 'Figure' && /Revenue/.test(x.text) && /-17%/.test(x.text))); assert.ok(d.some(x => x.kind === 'New risk wording' && /largest customer/.test(x.quote!))); assert.ok(d.some(x => x.kind === 'Dropped risk wording' && /hedging/.test(x.text))); });
test('quote checks reject invented quotes and wrong pages', () => { assert.equal(verifyQuote(CURRENT, 4, 'obtained a waiver from its lender in respect of a breach'), true); assert.equal(verifyQuote(CURRENT, 1, 'obtained a waiver from its lender in respect of a breach'), false); assert.equal(verifyQuote(CURRENT, 4, 'the auditors resigned with immediate effect'), false); assert.equal(verifyQuote(CURRENT, 99, 'anything at all here'), false); });
test('type and company are recognised', () => { assert.equal(classify(CURRENT, 'q3.pdf').type, 'Quarterly financial statement'); assert.equal(classify(['x'], 'TNB Annual Report 2025.pdf').type, 'Annual report'); assert.equal(matchCompany(['Tenaga Nasional Berhad annual report'], 'a.pdf', cs), 'TENAGA'); assert.equal(matchCompany(CURRENT, 'q3.pdf', cs), undefined); });

test('companies are recognised without confusing groups and subsidiaries', () => {
  const f = (q: string) => findCompanies(q, cs).map(c => c.id); assert.deepEqual(f('Is Tenaga financially healthy?'), ['TENAGA']); assert.deepEqual(f('Compare Maxis and CelcomDigi'), ['MAXIS', 'CDB']); assert.deepEqual(f('How is Sime Darby Property doing?'), ['SIMEPROP']); assert.deepEqual(f('risks for Petronas Chemicals'), ['PCHEM']); assert.deepEqual(f('Genting Malaysia outlook'), ['GENM']); assert.deepEqual(f('Which banks benefit from a rate rise in Malaysia?'), []); assert.deepEqual(f('Public Bank or Hong Leong Bank'), ['PBBANK', 'HLBANK']);
});
test('search ranks the right page first', () => assert.equal(searchPassages([{ id: 'd', name: 'r', pages: CURRENT }], 'covenant breach waiver lender')[0].page, 4));
const ask = (q: string) => { const c = findCompanies(q, cs), items = buildPack({ question: q, companies: c, docs: [], macro, developments: DEVELOPMENTS, risksOf }); return { items, text: offlineAnswer(q, { companies: c, items, all: cs, developments: DEVELOPMENTS, macro, risksOf }) }; };
test('rules answers follow the six-part structure and cite only real evidence', () => {
  for (const q of ['Is Tenaga financially healthy?', 'Why did Maybank profit fall?', 'Which has the stronger balance sheet, Maxis or CelcomDigi?', 'What are the biggest risks facing YTL Power?', 'How would a weaker ringgit affect Nestlé?', 'How would higher interest rates affect Gamuda?', 'Which Malaysian companies could benefit from Budget 2027?', "Is IHH management's outlook supported by its performance?", "How has Gamuda's strategy changed over five years?", 'What is happening in palm oil?', 'hello']) {
    const { items, text } = ask(q), H = [...text.matchAll(/^## (.*)$/gm)].map(m => m[1]); assert.deepEqual(H, [...ANSWER_HEADINGS], q); const ids = new Set(items.map(i => i.id)); for (const c of citedIds(text)) assert.ok(ids.has(c), `${q}: ${c}`); assert.ok(!/undefined|NaN|null/.test(text), `${q}\n${text}`);
  }
});
test('a false premise is challenged', () => { const up = cs.find(c => !c.bank && (c.annual[0].v.netIncome ?? 0) > (c.annual[1].v.netIncome ?? 0) && c.annual[1].v.netIncome! > 0)!; assert.match(ask(`Why did ${up.name} profit decline?`).text, /premise does not hold/); });
test('questions reach the right method', () => { assert.equal(intentOf('Why did profitability decline?', 1), 'why'); assert.equal(intentOf('which has the stronger balance sheet', 2), 'compare'); assert.equal(intentOf('What are the differences between these three annual reports?', 1), 'documents'); assert.equal(intentOf('How would a weaker ringgit affect this business?', 1), 'currency'); });
