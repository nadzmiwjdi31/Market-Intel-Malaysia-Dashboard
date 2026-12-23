import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';

export function useWidth() { const r = useRef<HTMLDivElement>(null), [w, set] = useState(0); useEffect(() => { const o = new ResizeObserver(e => set(Math.floor(e[0].contentRect.width))); o.observe(r.current!); return () => o.disconnect(); }, []); return [r, w] as const; }
export function ticks(lo: number, hi: number, n = 4): number[] { if (hi === lo) { hi += Math.abs(hi) * 0.1 || 1; lo -= Math.abs(lo) * 0.1; } const raw = (hi - lo) / n, p = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].find(m => m * p >= raw)! * p, out: number[] = []; for (let v = Math.floor(lo / s) * s; v <= hi + s * 0.999; v += s) out.push(+v.toPrecision(12)); return out; }
export interface S { name: string; points: [string, number | null][]; slot?: number; dash?: boolean }
const color = (i: number) => `var(--s${(i % 5) + 1})`;

function Shell({ label, table, legend, children }: { label: string; table: { head: string[]; rows: (string | number)[][] }; legend?: ReactNode; children: ReactNode }) {
  const [t, set] = useState(false);
  return <figure className="chart" aria-label={label}><div className="chart-h">{legend ?? <span />}<button className="link" onClick={() => set(!t)}>{t ? 'Show chart' : 'Show table'}</button></div>{t ? <div className="scroll tall"><table className="tbl"><thead><tr>{table.head.map((h, i) => <th key={i}>{h}</th>)}</tr></thead><tbody>{table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div> : children}</figure>;
}
const Legend = ({ s }: { s: S[] }) => <ul className="legend">{s.map((x, i) => <li key={x.name}><i style={{ background: color(x.slot ?? i) }} className={x.dash ? 'dash' : ''} />{x.name}</li>)}</ul>;

export function LineChart({ series, height = 260, fmt, label, x: fx = s => s, area, zero, step }: { series: S[]; height?: number; fmt: (v: number) => string; label: string; x?: (iso: string) => string; area?: boolean; zero?: boolean; step?: boolean }) {
  const [ref, w] = useWidth(), [hi, setHi] = useState<number | null>(null), id = useId();
  const dates = useMemo(() => [...new Set(series.flatMap(s => s.points.map(p => p[0])))].sort(), [series]);
  const T = useMemo(() => dates.map(d => Date.parse(d.length === 4 ? `${d}-12-31` : d)), [dates]);
  const vals = series.flatMap(s => s.points.map(p => p[1])).filter((v): v is number => v !== null);
  const table = { head: ['Period', ...series.map(s => s.name)], rows: [...dates].reverse().map(d => [fx(d), ...series.map(s => { const v = s.points.find(p => p[0] === d)?.[1]; return v == null ? '–' : fmt(v); })]) };
  if (!vals.length) return <div className="empty"><b>No data for this selection</b></div>;
  let lo = Math.min(...vals), hiV = Math.max(...vals); if (zero || (lo > 0 && lo < hiV * 0.25)) lo = Math.min(0, lo); if (zero) hiV = Math.max(0, hiV);
  const tk = ticks(lo, hiV), y0 = Math.min(tk[0], lo), y1 = Math.max(tk.at(-1)!, hiV), mr = 14, ml = Math.max(...tk.map(t => fmt(t).length)) * 6.8 + 12, mt = 10, mb = 26, iw = Math.max(10, w - ml - mr), ih = height - mt - mb;
  const X = (i: number) => ml + (T.length < 2 ? iw / 2 : ((T[i] - T[0]) / (T.at(-1)! - T[0])) * iw), Y = (v: number) => mt + ih - ((v - y0) / (y1 - y0 || 1)) * ih, at = new Map(dates.map((d, i) => [d, i]));
  const path = (s: S) => { let d = '', pen = false, last = 0; for (const [k, v] of [...s.points].sort((a, b) => a[0].localeCompare(b[0]))) { if (v === null) { pen = false; continue; } const px = X(at.get(k)!), py = Y(v); d += !pen ? `M${px.toFixed(1)},${py.toFixed(1)}` : step ? `L${px.toFixed(1)},${last.toFixed(1)}L${px.toFixed(1)},${py.toFixed(1)}` : `L${px.toFixed(1)},${py.toFixed(1)}`; pen = true; last = py; } return d; };
  const nx = Math.max(2, Math.min(dates.length, Math.floor(iw / 84))), xt = [...new Set(Array.from({ length: nx }, (_, i) => Math.round((i * (dates.length - 1)) / (nx - 1 || 1))))].filter((i, j, a) => !j || X(i) - X(a[j - 1]) > 62 || i === dates.length - 1);
  const move = (px: number) => { let b = 0; for (let i = 0; i < dates.length; i++) if (Math.abs(X(i) - px) < Math.abs(X(b) - px)) b = i; setHi(b); };
  return <Shell label={label} table={table} legend={series.length > 1 ? <Legend s={series} /> : undefined}><div ref={ref} className="plot" style={{ height }}>
    {w > 0 && <svg width={w} height={height} role="img" aria-labelledby={id} tabIndex={0} onPointerMove={e => move(e.clientX - e.currentTarget.getBoundingClientRect().left)} onPointerLeave={() => setHi(null)} onKeyDown={e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); setHi(h => Math.max(0, Math.min(dates.length - 1, (h ?? dates.length - 1) + (e.key === 'ArrowLeft' ? -1 : 1)))); } }} onBlur={() => setHi(null)}><title id={id}>{label}</title>
      {tk.map(t => <g key={t}><line x1={ml} x2={w - mr} y1={Y(t)} y2={Y(t)} className={t === 0 ? 'axis' : 'grid'} /><text x={ml - 8} y={Y(t) + 4} textAnchor="end">{fmt(t)}</text></g>)}
      {xt.map((i, j) => <text key={i} x={X(i)} y={height - 7} textAnchor={xt.length > 1 && j === 0 ? 'start' : j === xt.length - 1 && xt.length > 1 ? 'end' : 'middle'}>{fx(dates[i])}</text>)}
      {area && series.length === 1 && (() => { const s = series[0], P = s.points.filter(p => p[1] !== null).sort((a, b) => a[0].localeCompare(b[0])); return P.length > 1 && <path d={`${path(s)}L${X(at.get(P.at(-1)![0])!)},${Y(Math.max(y0, Math.min(0, y1)))}L${X(at.get(P[0][0])!)},${Y(Math.max(y0, Math.min(0, y1)))}Z`} fill={color(s.slot ?? 0)} opacity=".1" />; })()}
      {series.map((s, i) => <path key={s.name} d={path(s)} fill="none" stroke={color(s.slot ?? i)} strokeWidth="2" strokeLinejoin="round" strokeDasharray={s.dash ? '5 4' : undefined} />)}
      {dates.length < 14 && series.map((s, i) => s.points.map(([d, v]) => v !== null && <circle key={`${i}${d}`} cx={X(at.get(d)!)} cy={Y(v)} r="3.5" fill={color(s.slot ?? i)} stroke="var(--surface)" strokeWidth="1.5" />))}
      {hi !== null && <><line x1={X(hi)} x2={X(hi)} y1={mt} y2={mt + ih} className="cross" />{series.map((s, i) => { const v = s.points.find(p => p[0] === dates[hi])?.[1]; return v != null && <circle key={i} cx={X(hi)} cy={Y(v)} r="4.5" fill={color(s.slot ?? i)} stroke="var(--surface)" strokeWidth="2" />; })}</>}
    </svg>}
    {hi !== null && <div className="tip" style={{ left: Math.min(Math.max(X(hi), 80), w - 80), top: 0 }}><b>{fx(dates[hi])}</b>{series.map((s, i) => { const v = s.points.find(p => p[0] === dates[hi])?.[1]; return <span key={s.name}><i style={{ background: color(s.slot ?? i) }} />{series.length > 1 && s.name} <strong>{v == null ? '–' : fmt(v)}</strong></span>; })}</div>}
  </div></Shell>;
}

export function BarChart({ cats, series, height = 250, fmt, label }: { cats: string[]; series: { name: string; values: (number | null)[]; slot?: number }[]; height?: number; fmt: (v: number) => string; label: string }) {
  const [ref, w] = useWidth(), [hi, setHi] = useState<number | null>(null), id = useId(), vals = series.flatMap(s => s.values).filter((v): v is number => v !== null);
  if (!vals.length) return <div className="empty"><b>No data for this selection</b></div>;
  const tk = ticks(Math.min(0, ...vals), Math.max(0, ...vals)), y0 = tk[0], y1 = tk.at(-1)!, ml = Math.max(...tk.map(t => fmt(t).length)) * 6.8 + 12, mt = 10, mb = 26, iw = Math.max(10, w - ml - 8), ih = height - mt - mb, Y = (v: number) => mt + ih - ((v - y0) / (y1 - y0 || 1)) * ih, bw = iw / cats.length, g = Math.min(26, (bw * 0.72) / series.length), every = Math.max(1, Math.ceil(54 / bw));
  return <Shell label={label} table={{ head: ['Period', ...series.map(s => s.name)], rows: cats.map((c, i) => [c, ...series.map(s => (s.values[i] == null ? '–' : fmt(s.values[i]!)))]) }} legend={series.length > 1 ? <Legend s={series.map(s => ({ name: s.name, slot: s.slot, points: [] }))} /> : undefined}><div ref={ref} className="plot" style={{ height }}>
    {w > 0 && <svg width={w} height={height} role="img" aria-labelledby={id} onPointerLeave={() => setHi(null)}><title id={id}>{label}</title>
      {tk.map(t => <g key={t}><line x1={ml} x2={w - 8} y1={Y(t)} y2={Y(t)} className={t === 0 ? 'axis' : 'grid'} /><text x={ml - 8} y={Y(t) + 4} textAnchor="end">{fmt(t)}</text></g>)}
      {cats.map((c, i) => <g key={c} onPointerEnter={() => setHi(i)}><rect x={ml + i * bw} y={mt} width={bw} height={ih} fill={hi === i ? 'var(--hover)' : 'transparent'} />{series.map((s, j) => { const v = s.values[i]; if (v == null) return null; const x = ml + i * bw + (bw - g * series.length) / 2 + j * g, a = Y(Math.max(v, 0)), h = Math.max(1, Math.abs(Y(v) - Y(0))), r = Math.min(3, h, g / 2 - 1); return <path key={j} fill={color(s.slot ?? j)} d={v >= 0 ? `M${x + 1},${a + h}v${-(h - r)}q0,${-r} ${r},${-r}h${g - 2 - 2 * r}q${r},0 ${r},${r}v${h - r}z` : `M${x + 1},${a}v${h - r}q0,${r} ${r},${r}h${g - 2 - 2 * r}q${r},0 ${r},${-r}v${-(h - r)}z`} />; })}{(cats.length - 1 - i) % every === 0 && <text x={ml + (i + 0.5) * bw} y={height - 7} textAnchor="middle">{c}</text>}</g>)}
    </svg>}
    {hi !== null && <div className="tip" style={{ left: Math.min(Math.max(ml + (hi + 0.5) * bw, 80), w - 80), top: 0 }}><b>{cats[hi]}</b>{series.map((s, j) => <span key={s.name}><i style={{ background: color(s.slot ?? j) }} />{series.length > 1 && s.name} <strong>{s.values[hi] == null ? '–' : fmt(s.values[hi]!)}</strong></span>)}</div>}
  </div></Shell>;
}

/** Horizontal bridge: easier to label than vertical columns and it works on a phone. */
export function Bridge({ from, to, steps, fromLabel, toLabel, fmt }: { from: number; to: number; steps: { label: string; value: number; explain: string }[]; fromLabel: string; toLabel: string; fmt: (v: number) => string }) {
  let run = from; const rows = [{ label: fromLabel, a: 0, b: from, v: from, t: 'total', x: '' }, ...steps.map(s => { const a = run; run += s.value; return { label: s.label, a, b: run, v: s.value, t: s.value >= 0 ? 'up' : 'dn', x: s.explain }; }), { label: toLabel, a: 0, b: to, v: to, t: 'total', x: '' }];
  const lo = Math.min(0, ...rows.flatMap(r => [r.a, r.b])), hi = Math.max(0, ...rows.flatMap(r => [r.a, r.b])), P = (v: number) => ((v - lo) / (hi - lo || 1)) * 100;
  return <div className="bridge" role="table" aria-label="Profit bridge">{rows.map((r, i) => <div key={i} role="row" className={r.t} title={r.x}><span role="rowheader">{r.label}{r.x && <small>{r.x}</small>}</span><div role="cell" className="track"><i style={{ left: `${P(Math.min(r.a, r.b))}%`, width: `${Math.max(0.4, Math.abs(P(r.a) - P(r.b)))}%` }} /><em style={{ left: `${P(0)}%` }} /></div><b role="cell">{r.t === 'total' ? fmt(r.v) : `${r.v >= 0 ? '+' : ''}${fmt(r.v)}`}</b></div>)}</div>;
}
export function Spark({ pts, w = 96, h = 26, slot = 0 }: { pts: (number | null)[]; w?: number; h?: number; slot?: number }) {
  const v = pts.map((p, i) => [i, p] as const).filter((p): p is readonly [number, number] => p[1] !== null); if (v.length < 2) return <span className="mute">–</span>;
  const lo = Math.min(...v.map(p => p[1])), hi = Math.max(...v.map(p => p[1])), X = (i: number) => 3 + (i / (pts.length - 1)) * (w - 6), Y = (y: number) => h - 4 - ((y - lo) / (hi - lo || 1)) * (h - 8);
  return <svg className="spark" width={w} height={h} aria-hidden="true"><path d={v.map(([i, y], j) => `${j ? 'L' : 'M'}${X(i).toFixed(1)},${Y(y).toFixed(1)}`).join('')} fill="none" stroke={color(slot)} strokeWidth="1.5" strokeLinejoin="round" /><circle cx={X(v.at(-1)![0])} cy={Y(v.at(-1)![1])} r="2.3" fill={color(slot)} /></svg>;
}
/** Diverging horizontal bars for returns. */
export const HBars = ({ rows, fmt }: { rows: { label: ReactNode; value: number | null; sub?: string }[]; fmt: (v: number) => string }) => { const m = Math.max(1, ...rows.map(r => Math.abs(r.value ?? 0))); return <div className="hbars">{rows.map((r, i) => <div key={i}><span>{r.label}{r.sub && <small>{r.sub}</small>}</span><div className="track">{r.value !== null && <i className={r.value >= 0 ? 'up' : 'dn'} style={r.value >= 0 ? { left: '50%', width: `${(r.value / m) * 50}%` } : { right: '50%', width: `${(-r.value / m) * 50}%` }} />}<em style={{ left: '50%' }} /></div><b>{r.value === null ? '–' : fmt(r.value)}</b></div>)}</div>; };
