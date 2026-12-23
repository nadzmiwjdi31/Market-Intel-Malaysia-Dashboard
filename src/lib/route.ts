import { useEffect, useState } from 'react';
// Plain names only (#company-TENAGA), so links work both on a server and inside a Claude page.
const enc = (s: string) => s.replace(/&/g, '--and--');
export const href = (page: string, id?: string) => `#${page}${id ? `-${enc(id)}` : ''}`;
export const go = (page: string, id?: string) => { location.hash = href(page, id); };
const PAGES = ['overview', 'policy', 'companies', 'company', 'financials', 'documents', 'document', 'risk', 'industries', 'industry', 'compare', 'assistant', 'watchlist', 'archive', 'desk'];
const parse = () => { const h = decodeURIComponent(location.hash.slice(1)), p = PAGES.filter(x => h === x || h.startsWith(`${x}-`)).sort((a, b) => b.length - a.length)[0]; return { page: p ?? 'overview', id: p && h.length > p.length ? h.slice(p.length + 1).replace(/--and--/g, '&') : undefined }; };
export function useRoute() { const [r, set] = useState(parse); useEffect(() => { const f = () => set(parse()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []); return r; }
