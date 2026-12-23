import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { Company, Direction, EvidenceClass, Rag, SourceRef } from '../../shared/types.ts';
import { date } from '../../shared/format.ts';
import { useDesk } from '../lib/desk.tsx';
import { href } from '../lib/route.ts';

const P: Record<string, string> = {
  overview: 'M3 13h4l3-8 4 14 3-6h4', watchlist: 'M12 4l2.4 5 5.6.7-4.1 3.9 1 5.5L12 16.5 7.1 19.100l1-5.500L4 9.7 9.6 9z', company: 'M5 20V5h9v15M14 10h5v10M3 20h18M8 9h3M8 13h3', industry: 'M3 20V10l6 4v-4l6 4V5h5v15z', documents: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
  financials: 'M5 20v-7M11 20V6M17 20v-10M3 20h18', compare: 'M8 4v16M16 4v16M4 9h8M12 15h8', risk: 'M12 4l9 16H3zM12 10v5M12 17.500v.500', assistant: 'M4 5h16v11H10l-5 4v-4H4z', archive: 'M4 5h16v4H4zM6 9v11h12V9M10 13h4', desk: 'M4 7h10M18 7h2M4 17h4M12 17h8M14 5v4M8 15v4',
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16.5 16.500L21 21', close: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14', save: 'M6 4h12v17l-6-4-6 4z', down: 'M12 4v11M7 11l5 5 5-5M5 20h14', refresh: 'M20 11a8 8 0 10-2 6M20 5v6h-6', menu: 'M4 7h16M4 12h16M4 17h16', sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.600L7 7M17 17l1.4 1.400M18.4 5.600L17 7M7 17l-1.4 1.4', moon: 'M20 14A8 8 0 0110 4a8 8 0 1010 10z', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', up: 'M6 15l6-6 6 6', dn: 'M6 9l6 6 6-6', ext: 'M10 5H5v14h14v-5M13 5h6v6M19 5l-9 9',
};
export const Icon = ({ n, s = 18 }: { n: string; s?: number }) => <svg className="icon" width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[n]} /></svg>;

export function Panel({ title, note, actions, children, className = '', id }: { title?: ReactNode; note?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return <section className={`panel ${className}`} id={id}>{(title || actions) && <header className="panel-h"><div>{title && <h2>{title}</h2>}{note && <p className="note">{note}</p>}</div>{actions && <div className="row">{actions}</div>}</header>}{children}</section>;
}
export const Page = ({ title, lede, actions, children }: { title: ReactNode; lede?: ReactNode; actions?: ReactNode; children: ReactNode }) => <><header className="page-h"><div><h1>{title}</h1>{lede && <p>{lede}</p>}</div>{actions && <div className="row">{actions}</div>}</header>{children}</>;

const RAG_TXT: Record<Rag, string> = { red: 'Red', amber: 'Amber', green: 'Green', none: 'Not rated' };
/** Shape as well as colour, so the rating survives greyscale and colour blindness. */
export const RagMark = ({ rag, label }: { rag: Rag; label?: ReactNode }) => <span className={`rag rag-${rag}`}><svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true">{rag === 'red' ? <path d="M6 .500L11.7 11H.300z" /> : rag === 'amber' ? <path d="M6 .300L11.7 6 6 11.7.300 6z" /> : rag === 'green' ? <circle cx="6" cy="6" r="5.2" /> : <circle cx="6" cy="6" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.5" />}</svg>{label === undefined ? <span className="sr">{RAG_TXT[rag]}</span> : label === true ? RAG_TXT[rag] : label}</span>;
const CLS: Record<EvidenceClass, [string, string]> = { confirmed: ['Confirmed', 'A filed figure (as standardised by the data provider), an official statistic or announcement, or arithmetic on one'], reported: ['Reported', 'Stated by the press or a third party and not confirmed at source'], interpretation: ['Interpretation', 'Analytical judgement by this desk or its rules'], ai: ['AI-generated', 'Produced by an AI model. Check it against the evidence'] };
export const Cls = ({ c }: { c: EvidenceClass }) => <span className={`cls cls-${c}`} title={CLS[c][1]}>{CLS[c][0]}</span>;
export const DirMark = ({ d }: { d: Direction }) => <span className={`dir dir-${d}`}>{d === 'increasing' ? '▲ Increasing' : d === 'decreasing' ? '▼ Decreasing' : d === 'stable' ? '■ Stable' : 'Direction unknown'}</span>;
export const Delta = ({ v, d = 1, suffix = '%', invert }: { v: number | null | undefined; d?: number; suffix?: string; invert?: boolean }) => v == null || !Number.isFinite(v) ? <span className="mute">–</span> : <span className={Math.abs(v) < 0.05 ? 'mute' : (v > 0) !== !!invert ? 'pos' : 'neg'}>{v > 0 ? '+' : v < 0 ? '−' : ''}{Math.abs(v).toFixed(d)}{suffix}</span>;

const SHORT: Record<string, string> = { 'Department of Statistics Malaysia': 'DOSM', 'Bank Negara Malaysia': 'BNM', 'Ministry of Finance': 'MOF' };
export const Src = ({ s, short }: { s: SourceRef; short?: boolean }) => { const t = `${short ? SHORT[s.name.split(':')[0]] ?? s.name.split(':')[0] : s.name}${s.date ? `, ${date(s.date)}` : s.retrieved && !short ? `, retrieved ${date(s.retrieved)}` : ''}`; return s.url && /^https?:\/\//.test(s.url) ? <a className="src" href={s.url} target="_blank" rel="noopener noreferrer" title={s.name}>{t}</a> : <span className="src">{t}</span>; };
export const CoLink = ({ c, sub }: { c: Company; sub?: ReactNode }) => <a className="co" href={href('company', c.id)}><b>{c.name.replace(/ (Berhad|Bhd\.?)$/i, '')}</b>{sub ?? <small>{c.ticker ?? 'Private'}</small>}</a>;
export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => <div className="empty"><b>{title}</b>{children && <div>{children}</div>}</div>;

export function Tabs<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: [T, string][]; label: string }) {
  return <div className="tabs" role="tablist" aria-label={label}>{items.map(([v, t]) => <button key={v} role="tab" aria-selected={v === value} onClick={() => onChange(v)}>{t}</button>)}</div>;
}
export function Seg<T extends string | number>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: [T, string][]; label: string }) {
  return <div className="seg" role="group" aria-label={label}>{items.map(([v, t]) => <button key={v} aria-pressed={v === value} onClick={() => onChange(v)}>{t}</button>)}</div>;
}
export function Field({ label, children, hint }: { label: string; children: (id: string) => ReactNode; hint?: string }) { const id = useId(); return <div className="field"><label htmlFor={id}>{label}</label>{children(id)}{hint && <small>{hint}</small>}</div>; }

export function Dialog({ title, onClose, children, wide }: { title: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const r = useRef<HTMLDialogElement>(null); useEffect(() => { const d = r.current!; d.showModal(); return () => d.close(); }, []);
  return <dialog ref={r} className={wide ? 'wide' : ''} onCancel={e => { e.preventDefault(); onClose(); }} onMouseDown={e => { if (e.target === r.current) onClose(); }}><div className="dlg"><header><h2>{title}</h2><button className="ic" aria-label="Close" onClick={onClose}><Icon n="close" /></button></header>{children}</div></dialog>;
}
export function Confirm({ text, action, onYes, onNo }: { text: string; action: string; onYes: () => void; onNo: () => void }) { return <Dialog title={action} onClose={onNo}><p>{text}</p><div className="row end"><button onClick={onNo}>Cancel</button><button className="danger" onClick={onYes}>{action}</button></div></Dialog>; }

export function CompanyPicker({ onPick, exclude = [], placeholder = 'Add a company' }: { onPick: (c: Company) => void; exclude?: string[]; placeholder?: string }) {
  const { companies, universe, addListed, toast, backend } = useDesk(), [q, setQ] = useState(''), [busy, setBusy] = useState(false), id = useId(), s = q.trim().toLowerCase();
  const a = s ? companies.filter(c => !exclude.includes(c.id) && `${c.name} ${c.ticker}`.toLowerCase().includes(s)).slice(0, 6) : [], b = s.length > 1 && backend.kind === 'server' ? universe.filter(u => !companies.some(c => c.id === u.ticker) && `${u.name} ${u.ticker}`.toLowerCase().includes(s)).slice(0, 5) : [];
  const pick = (c: Company) => { onPick(c); setQ(''); };
  return <div className="picker"><input id={id} aria-label={placeholder} placeholder={busy ? 'Fetching…' : placeholder} disabled={busy} value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && a[0]) { e.preventDefault(); pick(a[0]); } if (e.key === 'Escape') setQ(''); }} />
    {(a.length > 0 || b.length > 0) && <ul className="pop">{a.map(c => <li key={c.id}><button onClick={() => pick(c)}><b>{c.name}</b><small>{c.ticker ?? 'Private'}</small></button></li>)}{b.map(u => <li key={u.ticker}><button onClick={async () => { setBusy(true); try { pick(await addListed(u.ticker)); } catch (e) { toast((e as Error).message, true); } setBusy(false); }}><b>{u.name}</b><small>{u.ticker}, fetch from source</small></button></li>)}</ul>}</div>;
}
export const useCopy = () => { const { toast } = useDesk(); return (t: string) => navigator.clipboard.writeText(t).then(() => toast('Copied'), () => toast('Copying was blocked by the browser', true)); };
