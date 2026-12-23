import { Component, lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useDesk } from './lib/desk.tsx';
import { go, href, useRoute } from './lib/route.ts';
import { Icon } from './components/ui.tsx';
import { date, daysSince } from '../shared/format.ts';
import { INDUSTRIES } from '../shared/research/industries.ts';
import { Overview, Policy } from './pages/Overview.tsx';
const Companies = lazy(() => import('./pages/Company.tsx').then(m => ({ default: m.Companies }))), CompanyPage = lazy(() => import('./pages/Company.tsx').then(m => ({ default: m.CompanyPage })));
const Financials = lazy(() => import('./pages/Financials.tsx')), Risk = lazy(() => import('./pages/Risk.tsx')), Compare = lazy(() => import('./pages/Compare.tsx')), Assistant = lazy(() => import('./pages/Assistant.tsx')), Archive = lazy(() => import('./pages/Archive.tsx')), DeskPage = lazy(() => import('./pages/Settings.tsx')), Watch = lazy(() => import('./pages/Watchlist.tsx'));
const Documents = lazy(() => import('./pages/Documents.tsx').then(m => ({ default: m.Documents }))), DocumentPage = lazy(() => import('./pages/Documents.tsx').then(m => ({ default: m.DocumentPage })));
const Industries = lazy(() => import('./pages/Industry.tsx').then(m => ({ default: m.Industries }))), IndustryPage = lazy(() => import('./pages/Industry.tsx').then(m => ({ default: m.IndustryPage })));

/** The ten sections, grouped by the stage of work they serve. */
const NAV: [string, [string, string, string[]][]][] = [
  ['Monitor', [['overview', 'Market Overview', ['policy']], ['watchlist', 'My Watchlist', []]]],
  ['Research', [['companies', 'Company Intelligence', ['company']], ['industries', 'Industry Intelligence', ['industry']], ['documents', 'Reports & Documents', ['document']]]],
  ['Analyse', [['financials', 'Financial Analysis', []], ['compare', 'Competitor Analysis', []]]],
  ['Identify risk', [['risk', 'Risk Monitor', []]]],
  ['Decide', [['assistant', 'AI Research Assistant', []], ['archive', 'Research Archive', []]]],
];
const ICON: Record<string, string> = { companies: 'company', industries: 'industry' };

export function App() {
  const { page, id } = useRoute(), d = useDesk(), [menu, setMenu] = useState(false), main = useRef<HTMLElement>(null);
  useEffect(() => { main.current?.scrollTo(0, 0); setMenu(false); }, [page, id]);
  // A Claude page sets its own theme; elsewhere the reader's choice applies.
  useEffect(() => { if (window.claude?.use) return; const r = document.documentElement; if (d.settings.theme === 'system') r.removeAttribute('data-theme'); else r.dataset.theme = d.settings.theme; }, [d.settings.theme]);
  useEffect(() => { const old = d.watched.map(i => d.company(i)).filter(c => c != null); void (async () => { for (const c of old) await d.snapshot(c).catch(() => {}); })(); /* once per visit */ }, []); // eslint-disable-line
  const old = d.dataDates.macro ? daysSince(d.dataDates.macro) : 0, dark = matchMedia('(prefers-color-scheme: dark)').matches, isDark = d.settings.theme === 'dark' || (d.settings.theme === 'system' && dark);
  return <div className="app">
    <header className="top"><button className="ic menu" aria-label="Open menu" onClick={() => setMenu(true)}><Icon n="menu" /></button><a className="brand" href="#overview">Malaysia Market Intelligence</a><Search />
      <div className="stat"><a href="#desk" title={d.ai.available ? d.ai.label : d.ai.reason}><i className={`dot ${d.ai.available ? 'on' : ''}`} /><span>{d.ai.available ? 'AI connected' : 'Rules only'}</span></a><a href="#desk"><span>Data {date(d.dataDates.macro)}{old > 7 ? `, ${old} days old` : ''}</span></a>{!window.claude?.use && <button className="ic" aria-label={isDark ? 'Use light mode' : 'Use dark mode'} onClick={() => d.setSettings({ theme: isDark ? 'light' : 'dark' })}><Icon n={isDark ? 'sun' : 'moon'} /></button>}</div></header>
    {menu && <button className="shade" aria-label="Close menu" onClick={() => setMenu(false)} />}
    <nav className={`nav ${menu ? 'open' : ''}`} aria-label="Sections">{NAV.map(([g, items]) => <div key={g}><h3>{g}</h3>{items.map(([p, t, sub]) => <a key={p} href={href(p)} aria-current={page === p || sub.includes(page) ? 'page' : undefined}><Icon n={ICON[p] ?? p} />{t}</a>)}</div>)}<h3>Setup</h3><a href="#desk" aria-current={page === 'desk' ? 'page' : undefined}><Icon n="desk" />Data & Settings</a></nav>
    <main className="main" ref={main}><Guard key={`${page}${id}`}><Suspense fallback={<p className="mute">Loading…</p>}>
      {page === 'overview' ? <Overview /> : page === 'policy' ? <Policy /> : page === 'companies' ? <Companies /> : page === 'company' ? <CompanyPage id={id} /> : page === 'financials' ? <Financials id={id} /> : page === 'documents' ? <Documents /> : page === 'document' ? <DocumentPage id={id} /> : page === 'risk' ? <Risk id={id} /> : page === 'industries' ? <Industries /> : page === 'industry' ? <IndustryPage id={id} /> : page === 'compare' ? <Compare id={id} /> : page === 'assistant' ? <Assistant key="a" id={id} /> : page === 'watchlist' ? <Watch /> : page === 'archive' ? <Archive /> : <DeskPage />}
    </Suspense></Guard></main>
    <div className="toasts" role="status">{d.toasts.map(t => <div key={t.id} className={t.bad ? 'bad' : ''}>{t.msg}</div>)}</div>
  </div>;
}
class Guard extends Component<{ children: ReactNode }, { e: Error | null }> { state = { e: null as Error | null }; static getDerivedStateFromError(e: Error) { return { e }; } render() { return this.state.e ? <div className="empty"><b>This page hit an error</b><span>{this.state.e.message}</span><button onClick={() => this.setState({ e: null })}>Try again</button></div> : this.props.children; } }

function Search() {
  const { companies, universe, cols, developments, addListed, toast, backend, macro } = useDesk(), [q, setQ] = useState(''), [open, setOpen] = useState(false), [sel, setSel] = useState(0), box = useRef<HTMLDivElement>(null), inp = useRef<HTMLInputElement>(null);
  useEffect(() => { const k = (e: KeyboardEvent) => { if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName))) { e.preventDefault(); inp.current?.focus(); inp.current?.select(); } }, c = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); }; addEventListener('keydown', k); addEventListener('mousedown', c); return () => { removeEventListener('keydown', k); removeEventListener('mousedown', c); }; }, []);
  const res = useMemo(() => {
    const s = q.trim().toLowerCase(); if (!s) return []; const has = (t: string) => t.toLowerCase().includes(s), out: { g: string; t: string; sub: string; run: () => void }[] = [];
    companies.filter(c => has(`${c.name} ${c.ticker}`)).sort((a, b) => +(b.ticker?.toLowerCase() === s) - +(a.ticker?.toLowerCase() === s)).slice(0, 6).forEach(c => out.push({ g: 'Companies', t: c.name, sub: c.ticker ?? 'Private', run: () => go('company', c.id) }));
    if (s.length > 1) universe.filter(u => !companies.some(c => c.id === u.ticker) && has(`${u.name} ${u.ticker}`)).slice(0, 5).forEach(u => out.push({ g: 'Other Bursa companies', t: u.name, sub: backend.kind === 'server' ? `${u.ticker}, add to desk` : u.ticker, run: async () => { toast(`Fetching ${u.name}…`); try { go('company', (await addListed(u.ticker)).id); } catch (e) { toast((e as Error).message, true); } } }));
    INDUSTRIES.filter(i => has(i.name)).slice(0, 4).forEach(i => out.push({ g: 'Industries', t: i.name, sub: '', run: () => go('industry', i.id) }));
    cols.documents.filter(x => has(`${x.name} ${x.type}`)).slice(0, 4).forEach(x => out.push({ g: 'Documents', t: x.name, sub: x.type, run: () => go('document', x.id) }));
    cols.notes.filter(x => has(`${x.title} ${x.text}`)).slice(0, 4).forEach(x => out.push({ g: 'Notes', t: x.title, sub: date(x.updated), run: () => go('archive') }));
    developments.filter(x => has(`${x.title} ${x.summary}`)).slice(0, 4).forEach(x => out.push({ g: 'Developments', t: x.title, sub: date(x.date), run: () => go('policy') }));
    Object.values(macro.series).filter(x => has(x.name)).slice(0, 3).forEach(x => out.push({ g: 'Indicators', t: x.name, sub: x.unit, run: () => go('overview') }));
    out.push({ g: 'Assistant', t: `Ask: ${q.trim()}`, sub: '', run: () => { sessionStorage.setItem('ask', q.trim()); go('assistant', 'new'); } }); return out;
  }, [q, companies, universe, cols, developments, macro, backend.kind, addListed, toast]);
  const run = (i: number) => { res[i]?.run(); setQ(''); setOpen(false); inp.current?.blur(); };
  return <div className="find" ref={box}><Icon n="search" /><input ref={inp} role="combobox" aria-expanded={open && res.length > 0} aria-controls="found" aria-label="Search the desk" placeholder="Search companies, industries, documents, or ask a question" value={q} onFocus={() => setOpen(true)} onChange={e => { setQ(e.target.value); setSel(0); setOpen(true); }} onKeyDown={e => { if (e.key === 'ArrowDown') { e.preventDefault(); setSel(s => Math.min(res.length - 1, s + 1)); } else if (e.key === 'ArrowUp') { e.preventDefault(); setSel(s => Math.max(0, s - 1)); } else if (e.key === 'Enter') run(sel); else if (e.key === 'Escape') { setOpen(false); inp.current?.blur(); } }} />{!q && <kbd>/</kbd>}
    {open && res.length > 0 && <div className="results" id="found" role="listbox">{res.map((r, i) => <div key={i}>{(i === 0 || res[i - 1].g !== r.g) && <h3>{r.g}</h3>}<button role="option" aria-selected={i === sel} onPointerEnter={() => setSel(i)} onClick={() => run(i)}><span>{r.t}</span><small>{r.sub}</small></button></div>)}</div>}</div>;
}
