import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { Company, MacroData, Period } from '../shared/types.ts';
import { metric, METRICS, metricsFor, priorYear, trailing } from '../shared/analysis/metrics.ts';
import { explain, profitBridge } from '../shared/analysis/drivers.ts';
import { assessRisks, ragOf } from '../shared/analysis/risk.ts';
import { assess, dataGaps } from '../shared/analysis/assess.ts';
import { compare } from '../shared/analysis/compare.ts';
import { DEVELOPMENTS, KLCI } from '../shared/research/developments.ts';
import { INDUSTRIES } from '../shared/research/industries.ts';
import { TRACKED } from '../shared/tickers.ts';
import { unflatten } from '../server/connectors/companies.ts';

const read = (f: string) => JSON.parse(readFileSync(new URL(`../public/data/${f}`, import.meta.url), 'utf8'));
const cs: Company[] = read('companies.json').companies, macro: MacroData = read('macro.json');
const P = (end: string, v: Period['v'], kind: Period['kind'] = 'annual'): Period => ({ label: end, end, kind, audit: 'unknown', v });
const co = (annual: Period[], quarterly: Period[] = [], extra: Partial<Company> = {}): Company => ({ id: 'T', name: 'Test Berhad', industry: 'manufacturing', listed: false, currency: 'MYR', annual, quarterly, source: { name: 'test', tier: 'user' }, ...extra });

test('ratios match hand calculations', () => {
  const a = P('2025-12-31', { revenue: 1200, operatingIncome: 120, netIncome: 60, equity: 700, assets: 1500, debt: 400, cash: 100, ebitda: 200, interestExpense: 30, currentAssets: 500, currentLiabilities: 400, ocf: 90, fcf: 40, eps: 0.6, dps: 0.3 }), b = P('2024-12-31', { revenue: 1000, netIncome: 80, equity: 500, assets: 1300 }), c = co([a, b]);
  assert.equal(metric(c, a, 'revenueGrowth')!.toFixed(4), '20.0000'); assert.equal(metric(c, a, 'profitGrowth'), -25); assert.equal(metric(c, a, 'opMargin'), 10);
  assert.equal(metric(c, a, 'roe'), 10); assert.equal(metric(c, a, 'netDebtToEbitda'), 1.5); assert.equal(metric(c, a, 'interestCover'), 4); assert.equal(metric(c, a, 'currentRatio'), 1.25); assert.equal(metric(c, a, 'cashConversion'), 1.5); assert.equal(metric(c, a, 'payout'), 50);
});
test('missing data stays missing and never becomes zero', () => {
  const c = co([P('2025-12-31', { revenue: 100 })]); for (const m of METRICS) { const x = metric(c, c.annual[0], m.id); assert.ok(m.id === 'revenue' ? x === 100 : x === null, m.id); }
});
test('misleading ratios are withheld', () => {
  const neg = P('2025-12-31', { netIncome: 10, equity: -50, commonEquity: -50, debt: 100, ebitda: -5, cash: 0, assets: 100, revenue: 100 }), c = co([neg, P('2024-12-31', { netIncome: -20, revenue: 90 })]);
  assert.equal(metric(c, neg, 'roe'), null); assert.equal(metric(c, neg, 'debtToEquity'), null); assert.equal(metric(c, neg, 'netDebtToEbitda'), null); assert.equal(metric(c, neg, 'profitGrowth'), null, 'growth from a loss is meaningless');
});
test('unlike periods are never compared', () => {
  const q = P('2026-03-31', { revenue: 10 }, 'quarter'), c = co([P('2025-12-31', { revenue: 40 })], [q, P('2025-12-31', { revenue: 11 }, 'quarter')]); assert.equal(priorYear(c, q), null); assert.equal(metric(c, q, 'revenueGrowth'), null); assert.equal(trailing(c, q, 'revenue'), null, 'needs four quarters');
});
test('every profit bridge in the dataset sums to the reported change', () => {
  let n = 0; for (const c of cs) for (const p of [...c.annual, ...c.quarterly]) { const b = profitBridge(c, p); if (!b) continue; n++; const sum = b.from + b.steps.reduce((s, x) => s + x.value, 0); assert.ok(Math.abs(sum - b.to) < Math.max(5, Math.abs(b.to) * 1e-6), `${c.id} ${p.label}: ${sum} vs ${b.to}`); } assert.ok(n > 800, `${n} bridges`);
});
test('risk rules cite evidence and respond to thresholds', () => {
  for (const c of cs) for (const r of assessRisks(c, { macro, developments: DEVELOPMENTS })) { assert.ok(r.evidence.length && r.evidence.every(e => e.text && e.source.name), r.id); assert.ok(r.indicators.length && r.mitigations.length && r.implications, r.id); assert.ok(r.probability >= 1 && r.probability <= 5 && r.impact >= 1 && r.impact <= 5); }
  const c = co([P('2025-12-31', { debt: 150, cash: 0, equity: 100, ebitda: 100, revenue: 100, netIncome: 10 })]), has = (t: number) => assessRisks(c, { thresholds: { debtToEquity: t, netDebtToEbitda: 9, interestCover: 3, currentRatio: 1.2, marginDropPts: 2, profitDropPct: 15 } }).some(r => r.type === 'Increasing debt'); assert.equal(has(1), true); assert.equal(has(2), false);
  assert.equal(ragOf({ probability: 4, impact: 3 }), 'red'); assert.equal(ragOf({ probability: 4, impact: 3 }, { amber: 6, red: 15 }), 'amber');
});
test('banks are not judged on corporate ratios', () => {
  const banks = cs.filter(c => c.bank); assert.ok(banks.length >= 5); for (const b of banks) { assert.ok(!metricsFor(b).some(m => ['debtToEquity', 'currentRatio', 'fcf'].includes(m.id))); assert.ok(!assess(b).some(d => ['balance-sheet', 'liquidity'].includes(d.id))); assert.ok(!assessRisks(b).some(r => ['leverage', 'liquidity', 'negative-fcf'].some(k => r.id.endsWith(k)))); }
});
test('comparison warns about unlike business models and never ranks', () => {
  const pick = ['MAYBANK', 'TENAGA'].map(i => cs.find(c => c.id === i)!), r = compare(pick, c => cs.filter(x => x.industry === c.industry)); assert.ok(r.cautions.some(x => /2 industries/.test(x))); assert.ok(!/\b(best|winner|rank(ed)? (first|1))\b/i.test(JSON.stringify(r)));
});
test('explanations handle a swing to loss', () => { const c = co([P('2025-12-31', { revenue: 90, netIncome: -10, operatingIncome: -5, pretax: -9, tax: 1, interestExpense: 4 }), P('2024-12-31', { revenue: 100, netIncome: 10, operatingIncome: 16, pretax: 13, tax: 3, interestExpense: 3 })]), e = explain(c, c.annual[0]); assert.match(e.what[1].text, /turned into a net loss/); assert.ok(e.so.every(s => s.cls === 'interpretation')); });

test('shipped data: every company and series has a source, period and sane values', () => {
  assert.deepEqual(cs.map(c => c.id).sort(), Object.values(TRACKED).flat().sort());
  for (const c of cs) { assert.ok(c.source.url && c.source.date && c.annual.length >= 3 && c.quarterly.length >= 4, `${c.id}: ${c.annual.length} years, ${c.quarterly.length} quarters`); if (c.annual.length < 5) assert.ok(dataGaps(c).some(g => /annual periods? held/.test(g.text)), `${c.id} short history must be disclosed`); assert.deepEqual(c.annual.map(p => p.end), [...c.annual.map(p => p.end)].sort().reverse()); const a = c.annual[0].v; assert.ok(a.revenue! > 0 && a.assets! > 0, c.id); assert.ok(Math.abs(a.assets! - a.liabilities! - a.equity!) / a.assets! < 0.01, `${c.id} balance sheet`); assert.ok(dataGaps(c).length); }
  for (const s of Object.values(macro.series)) { assert.ok(s.source.url && s.points.length > 1, s.id); assert.equal(new Set(s.points.map(p => p[0])).size, s.points.length, `${s.id} has duplicate dates`); assert.ok(s.points.every((p, i) => !i || p[0] > s.points[i - 1][0]), s.id); }
});
test('research content: every development is sourced and refers to known companies and industries', () => {
  const ids = new Set(cs.map(c => c.id)), ind = new Set(INDUSTRIES.map(i => i.id)); assert.equal(ind.size, 14);
  for (const d of DEVELOPMENTS) { assert.ok(d.sources.length && d.sources.every(s => /^https:\/\//.test(s.url!)), d.id); assert.ok(d.companies?.every(c => ids.has(c)) ?? true, `${d.id} ${d.companies}`); assert.ok(d.industries.every(i => ind.has(i.id))); if (d.evidence === 'confirmed') assert.ok(d.sources.some(s => s.tier === 'primary'), `${d.id} is marked confirmed without a primary source`); }
  for (const i of INDUSTRIES) for (const k of [i.growth, i.size, ...i.drivers]) if (k) assert.ok(macro.series[k], `${i.id}: ${k}`); assert.ok(KLCI.points.every(p => p.source.url && p.date));
});
test('page data decoder resolves references and sentinels', () => assert.deepEqual(unflatten([{ a: 1, b: 2, c: -1 }, 5, [3, 3], 'x']), { a: 5, b: ['x', 'x'], c: undefined }));
