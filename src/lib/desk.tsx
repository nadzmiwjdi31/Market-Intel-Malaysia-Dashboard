import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Company, Development, DocMeta, Level, MacroData, Period, Rag, Risk, Settings, UniverseRow } from '../../shared/types.ts';
import { DEFAULT_THRESHOLDS } from '../../shared/types.ts';
import { DEVELOPMENTS } from '../../shared/research/developments.ts';
import { assessRisks, ragOf, score } from '../../shared/analysis/risk.ts';
import { assess } from '../../shared/analysis/assess.ts';
import { metric } from '../../shared/analysis/metrics.ts';
import { uid } from '../../shared/format.ts';
import { connect, type Backend, type Col, type ServerStatus } from './store.ts';
import { connectAI, type AI } from './ai.ts';

export interface Watchlist { id: string; name: string; companies: string[]; created: string }
export interface Note { id: string; title: string; text: string; companyId?: string; created: string; updated: string; tags?: string[]; kind?: 'note' | 'answer' }
export interface Bookmark { id: string; text: string; detail?: string; companyId?: string; docId?: string; page?: number | null; url?: string; created: string; origin: string }
export interface Group { id: string; name: string; companies: string[]; created: string }
export interface Chat { id: string; title: string; created: string; updated: string; turns: { role: 'user' | 'assistant'; content: string; at: string; engine?: string; evidence?: import('../../shared/research/evidence.ts').Item[]; sources?: { url: string; title: string }[]; truncated?: boolean }[] }
export interface TrackedRisk { id: string; companyId: string; risk: Risk; status: 'open' | 'watching' | 'mitigated' | 'closed'; created: string; history: { at: string; probability: Level; impact: Level; direction: Risk['direction']; status: string; note?: string }[] }
export interface Snapshot { id: string; companyId: string; at: string; period: string; dims: { id: string; name: string; rag: Rag }[]; risks: { id: string; title: string; score: number; rag: Rag }[]; price?: number; metrics: Record<string, number | null> }
export interface Patch { id: string; patch: true; profile?: Company['profile']; periods?: Period[]; industry?: Company['industry'] }
interface Cols { watchlists: Watchlist[]; companies: (Company | Patch)[]; notes: Note[]; documents: DocMeta[]; bookmarks: Bookmark[]; risks: TrackedRisk[]; groups: Group[]; chats: Chat[]; snapshots: Snapshot[]; settings: (Settings & { id: string })[]; developments: Development[] }
const NAMES: (keyof Cols)[] = ['watchlists', 'companies', 'notes', 'documents', 'bookmarks', 'risks', 'groups', 'chats', 'snapshots', 'settings', 'developments'];
export const DEFAULT_SETTINGS: Settings = { theme: 'system', amber: 6, red: 12, thresholds: DEFAULT_THRESHOLDS, months: 36, panels: ['indicators', 'attention', 'equities', 'watchlist', 'developments', 'announcements'] };
const isPatch = (c: Company | Patch): c is Patch => 'patch' in c;

export interface Desk {
  ready: boolean; backend: Backend; status: ServerStatus | null; ai: AI; macro: MacroData; universe: UniverseRow[]; companies: Company[]; dataDates: { companies: string; macro: string; universe: string };
  cols: Cols; settings: Settings; developments: Development[];
  save<K extends keyof Cols>(c: K, v: Cols[K][number]): Promise<void>; remove(c: keyof Cols, id: string): Promise<void>; setSettings(p: Partial<Settings>): void;
  company(id?: string): Company | undefined; risksOf(c: Company): Risk[]; peersOf(c: Company): Company[]; watched: string[];
  docText(id: string): Promise<string[]>; saveDocText(id: string, pages: string[]): Promise<void>; removeDoc(id: string): Promise<void>;
  reloadData(what?: 'macro' | 'companies'): Promise<void>; addListed(ticker: string): Promise<Company>; snapshot(c: Company, force?: boolean): Promise<boolean>;
  toast(msg: string, bad?: boolean): void; toasts: { id: string; msg: string; bad?: boolean }[]; bookmark(b: Omit<Bookmark, 'id' | 'created'>): void; backup(): Promise<string>; restore(json: string): Promise<number>;
}
const Ctx = createContext<Desk | null>(null);
export const useDesk = () => useContext(Ctx)!;
const EMPTY = Object.fromEntries(NAMES.map(n => [n, []])) as unknown as Cols;
const isServer = (b: Backend) => b.kind === 'server';

export function DeskProvider({ children }: { children: ReactNode }) {
  const [base, setBase] = useState<{ backend: Backend; status: ServerStatus | null; ai: AI } | null>(null), [cols, setCols] = useState<Cols>(EMPTY), [fail, setFail] = useState('');
  const [macro, setMacro] = useState<MacroData>({ generated: '', series: {} }), [shipped, setShipped] = useState<{ generated: string; companies: Company[] }>({ generated: '', companies: [] }), [uni, setUni] = useState<{ generated: string; rows: UniverseRow[] }>({ generated: '', rows: [] });
  const [toasts, setToasts] = useState<Desk['toasts']>([]), text = useRef(new Map<string, string[]>()), live = useRef(cols); live.current = cols;
  const toast = useCallback((msg: string, bad?: boolean) => { const id = uid(); setToasts(t => [...t.slice(-2), { id, msg, bad }]); setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), bad ? 8000 : 3500); }, []);
  const load = useCallback(async (b: Backend, f: 'macro' | 'companies' | 'universe') => { const r = await fetch(isServer(b) ? `/api/data/${f}` : `./data/${f}.json`); if (!r.ok) throw new Error(`Could not load ${f} data`); return r.json(); }, []);

  useEffect(() => { let off = false; (async () => {
    const { backend, status } = await connect();
    const [m, c, u, ...lists] = await Promise.all([load(backend, 'macro'), load(backend, 'companies'), load(backend, 'universe'), ...NAMES.map(n => backend.list(n as Col))]);
    if (off) return; const loaded = Object.fromEntries(NAMES.map((n, i) => [n, lists[i]])) as unknown as Cols;
    setMacro(m); setShipped(c); setUni(u); setCols(loaded); setBase({ backend, status, ai: await connectAI(backend, status) });
  })().catch(e => { if (!off) setFail(e instanceof Error ? e.message : 'The desk could not start.'); }); return () => { off = true; }; }, [load]);

  const settings = useMemo<Settings>(() => { const s = cols.settings.find(x => x.id === 'main'); return { ...DEFAULT_SETTINGS, ...s, thresholds: { ...DEFAULT_THRESHOLDS, ...s?.thresholds } }; }, [cols.settings]);
  const developments = useMemo(() => [...cols.developments, ...DEVELOPMENTS].sort((a, b) => b.date.localeCompare(a.date)), [cols.developments]);
  const companies = useMemo(() => {
    const patches = new Map(cols.companies.filter(isPatch).map(p => [p.id, p])), own = cols.companies.filter((c): c is Company => !isPatch(c)), all = [...shipped.companies.filter(c => !own.some(o => o.id === c.id)), ...own];
    return all.map(c => { const p = patches.get(c.id); if (!p) return c; const mix = (list: Period[], kind: Period['kind']) => { const mine = (p.periods ?? []).filter(x => x.kind === kind); return [...list.map(x => { const m = mine.find(y => y.end === x.end); return m ? { ...x, audit: m.audit, source: m.source, v: { ...x.v, ...m.v } } : x; }), ...mine.filter(m => !list.some(x => x.end === m.end))].sort((a, b) => b.end.localeCompare(a.end)); }; return { ...c, industry: p.industry ?? c.industry, profile: { ...c.profile, ...p.profile }, annual: mix(c.annual, 'annual'), quarterly: mix(c.quarterly, 'quarter') }; });
  }, [shipped, cols.companies]);
  const byId = useMemo(() => new Map(companies.map(c => [c.id, c])), [companies]);
  const auto = useMemo(() => new Map(companies.map(c => [c.id, assessRisks(c, { macro, developments, thresholds: settings.thresholds })])), [companies, macro, developments, settings.thresholds]);
  const risksOf = useCallback((c: Company) => {
    const mine = cols.risks.filter(r => r.companyId === c.id), map = new Map(mine.map(r => [r.id, r]));
    const list = (auto.get(c.id) ?? []).map(r => { const t = map.get(r.id); return t ? { ...r, probability: t.risk.probability, impact: t.risk.impact, direction: t.risk.direction } : r; }), extra = mine.filter(t => !list.some(r => r.id === t.id)).map(t => t.risk);
    return [...list, ...extra].filter(r => map.get(r.id)?.status !== 'closed').sort((a, b) => score(b) - score(a));
  }, [auto, cols.risks]);

  const save = useCallback(async <K extends keyof Cols>(c: K, v: Cols[K][number]) => {
    const before = live.current[c]; setCols(s => { const l = s[c] as { id: string }[], i = l.findIndex(x => x.id === v.id); return { ...s, [c]: i >= 0 ? l.map((x, j) => (j === i ? v : x)) : [...l, v] }; });
    try { await base!.backend.put(c as Col, v.id, v); } catch (e) { setCols(s => ({ ...s, [c]: before })); toast(`Not saved: ${e instanceof Error ? e.message : 'storage error'}`, true); throw e; }
  }, [base, toast]);
  const remove = useCallback(async (c: keyof Cols, id: string) => { const before = live.current[c]; setCols(s => ({ ...s, [c]: (s[c] as { id: string }[]).filter(x => x.id !== id) })); try { await base!.backend.del(c as Col, id); } catch (e) { setCols(s => ({ ...s, [c]: before })); toast('Not deleted. Check the connection and try again.', true); throw e; } }, [base, toast]);

  if (fail) return <div className="boot"><h1>The desk could not start</h1><p>{fail}. Reload the page, or check that the server is running.</p></div>;
  if (!base) return <div className="boot"><p>Opening the research desk…</p></div>;
  const CH = 40;
  const desk: Desk = {
    ready: true, ...base, macro, universe: uni.rows, companies, dataDates: { companies: shipped.generated, macro: macro.generated, universe: uni.generated }, cols, settings, developments, save, remove, toasts, toast,
    setSettings: p => { void save('settings', { ...settings, ...p, id: 'main' }).catch(() => {}); },
    company: id => (id ? byId.get(id) : undefined), risksOf, peersOf: c => companies.filter(x => x.industry === c.industry), watched: [...new Set(cols.watchlists.flatMap(w => w.companies))],
    async docText(id) { const hit = text.current.get(id); if (hit) return hit; const out: string[] = []; for (let i = 0; ; i++) { const p = await base.backend.get<{ pages: string[]; last: boolean }>('docpages', `${id}-${i}`); if (!p) { if (!i) throw new Error('The text of this document is missing.'); break; } out.push(...p.pages); if (p.last) break; } text.current.set(id, out); return out; },
    async saveDocText(id, pages) { text.current.set(id, pages); for (let i = 0; i * CH < pages.length; i++) await base.backend.put('docpages', `${id}-${i}`, { id: `${id}-${i}`, pages: pages.slice(i * CH, (i + 1) * CH), last: (i + 1) * CH >= pages.length }); },
    async removeDoc(id) { const d = cols.documents.find(x => x.id === id); await remove('documents', id); for (let i = 0; i * CH < (d?.pages ?? 1); i++) await base.backend.del('docpages', `${id}-${i}`); await base.backend.delFile(id); text.current.delete(id); },
    async reloadData(what) { if (what !== 'companies') setMacro(await load(base.backend, 'macro')); if (what !== 'macro') setShipped(await load(base.backend, 'companies')); },
    async addListed(ticker) { const have = byId.get(ticker); if (have) return have; if (!isServer(base.backend)) throw new Error('Fetching a new listed company needs the server. You can add it by hand instead.'); const r = await fetch(`/api/refresh/company/${encodeURIComponent(ticker)}`, { method: 'POST' }); const j = await r.json(); if (!r.ok) throw new Error(j.error); const c: Company = { ...j, custom: true }; await save('companies', c); return c; },
    async snapshot(c, force) {
      const p = [c.quarterly[0], c.annual[0]].filter(Boolean).sort((a, b) => b.end.localeCompare(a.end))[0]; if (!p) return false;
      const s: Snapshot = { id: uid(), companyId: c.id, at: new Date().toISOString(), period: p.label, dims: assess(c).map(d => ({ id: d.id, name: d.name, rag: d.rag })), risks: risksOf(c).map(r => ({ id: r.id, title: r.title, score: score(r), rag: ragOf(r, settings) })), price: c.price?.last, metrics: { roe: metric(c, c.annual[0], 'roe'), debtToEquity: metric(c, p, 'debtToEquity'), opMargin: metric(c, p, 'opMargin') } };
      const last = cols.snapshots.filter(x => x.companyId === c.id).sort((a, b) => b.at.localeCompare(a.at))[0], sig = (x: Snapshot) => JSON.stringify([x.period, x.dims.map(d => d.rag), x.risks.map(r => [r.id, r.score])]);
      if (!force && last && sig(last) === sig(s)) return false; await save('snapshots', s); return true;
    },
    bookmark(b) { void save('bookmarks', { ...b, id: uid(), created: new Date().toISOString() }).then(() => toast('Saved to Research Archive'), () => {}); },
    async backup() { const docpages = await base.backend.list('docpages'); return JSON.stringify({ app: 'market-intel-malaysia', version: 1, at: new Date().toISOString(), cols, docpages }); },
    async restore(json) { const j = JSON.parse(json); if (j.app !== 'market-intel-malaysia' || !j.cols) throw new Error('This is not a backup from this desk.'); let n = 0; for (const k of NAMES) for (const v of j.cols[k] ?? []) if (v?.id) { await base.backend.put(k as Col, v.id, v); n++; } for (const v of j.docpages ?? []) if (v?.id) await base.backend.put('docpages', v.id, v); setCols(Object.fromEntries(await Promise.all(NAMES.map(async k => [k, await base.backend.list(k as Col)]))) as unknown as Cols); return n; },
  };
  return <Ctx.Provider value={desk}>{children}</Ctx.Provider>;
}
