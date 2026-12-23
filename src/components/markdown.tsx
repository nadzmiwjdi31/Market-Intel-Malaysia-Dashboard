import type { ReactNode } from 'react';
/** A small Markdown renderer that only ever builds React nodes, so model output cannot inject markup. */
export function Markdown({ text, cite }: { text: string; cite?: (id: string) => ReactNode }) {
  const inline = (s: string, k = ''): ReactNode[] => { const out: ReactNode[] = []; const re = /\*\*(.+?)\*\*|\[(Fact|Estimate|Assumption|Opinion)\]|\[((?:[A-Z]\d+)(?:\s*[,;]\s*[A-Z]\d+)*)\]|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|`([^`]+)`|(?<![*\w])\*([^*\n]+)\*(?!\w)/g; let i = 0, m; while ((m = re.exec(s))) { if (m.index > i) out.push(s.slice(i, m.index)); const key = `${k}${m.index}`; out.push(m[1] ? <b key={key}>{inline(m[1], key)}</b> : m[2] ? <span key={key} className="lab">{m[2]}</span> : m[3] ? <span key={key}>{cite ? m[3].split(/\s*[,;]\s*/).map(c => cite(c)) : m[0]}</span> : m[4] ? <a key={key} href={m[5]} target="_blank" rel="noopener noreferrer">{m[4]}</a> : m[6] ? <code key={key}>{m[6]}</code> : <em key={key}>{m[7]}</em>); i = re.lastIndex; } if (i < s.length) out.push(s.slice(i)); return out; };
  const out: ReactNode[] = [], L = text.split('\n'); let i = 0;
  while (i < L.length) {
    const l = L[i]; let m;
    if (!l.trim()) { i++; continue; }
    if ((m = /^(#{1,4})\s+(.*)/.exec(l))) { out.push(m[1].length <= 2 ? <h2 key={i}>{inline(m[2])}</h2> : <h3 key={i}>{inline(m[2])}</h3>); i++; continue; }
    if (/^\s*\|.*\|\s*$/.test(l)) { const r: string[][] = [], s = i; while (i < L.length && /^\s*\|/.test(L[i])) { if (!/^[\s|:-]+$/.test(L[i])) r.push(L[i].trim().replace(/^\||\|$/g, '').split('|').map(x => x.trim())); i++; } out.push(<div key={s} className="scroll"><table><thead><tr>{r[0]?.map((c, j) => <th key={j}>{inline(c)}</th>)}</tr></thead><tbody>{r.slice(1).map((x, a) => <tr key={a}>{x.map((c, j) => <td key={j}>{inline(c)}</td>)}</tr>)}</tbody></table></div>); continue; }
    if (/^\s*([-*]|\d+[.)])\s+/.test(l)) { const ol = /^\s*\d/.test(l), s = i, it: string[] = []; while (i < L.length && (/^\s*([-*]|\d+[.)])\s+/.test(L[i]) || (L[i].trim() && /^\s{2,}/.test(L[i])))) { if (/^\s*([-*]|\d+[.)])\s+/.test(L[i])) it.push(L[i].replace(/^\s*([-*]|\d+[.)])\s+/, '')); else it[it.length - 1] += ` ${L[i].trim()}`; i++; } const li = it.map((x, j) => <li key={j}>{inline(x)}</li>); out.push(ol ? <ol key={s}>{li}</ol> : <ul key={s}>{li}</ul>); continue; }
    const s = i, p: string[] = []; while (i < L.length && L[i].trim() && !/^(#{1,4}\s|\s*[-*]\s|\s*\d+[.)]\s|\s*\|)/.test(L[i])) p.push(L[i++]); if (i === s) { p.push(L[i++]); } out.push(<p key={s}>{inline(p.join(' '))}</p>);
  }
  return <div className="md">{out}</div>;
}
