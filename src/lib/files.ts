// Reads uploads in the browser into one text string per page.
import type { PDFDocumentProxy } from 'pdfjs-dist';
export interface Extracted { pages: string[]; scanned: boolean }
let lib: Promise<typeof import('pdfjs-dist')> | null = null;
const pdfjs = () => (lib ??= (async () => { const [m, w] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]); m.GlobalWorkerOptions.workerSrc = w.default; return m; })());
export const openPdf = async (data: ArrayBuffer): Promise<PDFDocumentProxy> => (await pdfjs()).getDocument({ data, isEvalSupported: false } as any).promise;

/** Rebuild lines from positioned text so table rows stay on one line. */
export function layout(items: { str: string; x: number; y: number; w: number; h: number }[]): string {
  const rows: { y: number; h: number; c: typeof items }[] = [];
  for (const i of items.filter(i => i.str.trim())) { const r = rows.find(r => Math.abs(r.y - i.y) < Math.max(2, Math.min(r.h, i.h) * 0.4)); if (r) r.c.push(i); else rows.push({ y: i.y, h: i.h || 8, c: [i] }); }
  rows.sort((a, b) => b.y - a.y); let out = '', last: (typeof rows)[0] | null = null;
  for (const r of rows) {
    r.c.sort((a, b) => a.x - b.x); let line = '', end = -1;
    for (const c of r.c) { const gap = c.x - end; line += end < 0 ? c.str : gap > r.h * 1.4 ? `   ${c.str}` : gap > r.h * 0.12 && !line.endsWith(' ') && !c.str.startsWith(' ') ? ` ${c.str}` : c.str; end = c.x + c.w; }
    if (last) out += last.y - r.y > Math.max(last.h, r.h) * 1.9 ? '\n\n' : '\n'; out += line.trim(); last = r;
  }
  return out;
}
export async function extract(f: File, onProgress?: (done: number, total: number) => void): Promise<Extracted> {
  const n = f.name.toLowerCase();
  if (f.type === 'application/pdf' || n.endsWith('.pdf')) {
    let pdf: PDFDocumentProxy; try { pdf = await openPdf(await f.arrayBuffer()); } catch (e: any) { throw new Error(e?.name === 'PasswordException' ? 'This PDF is password-protected. Remove the password and upload it again.' : 'This file could not be read as a PDF.'); }
    const pages: string[] = [];
    for (let i = 1; i <= pdf.numPages; i++) { const p = await pdf.getPage(i), t = await p.getTextContent(); pages.push(layout(t.items.filter((x: any) => 'str' in x).map((x: any) => ({ str: x.str, x: x.transform[4], y: x.transform[5], w: x.width, h: x.height || Math.abs(x.transform[3]) })))); p.cleanup(); onProgress?.(i, pdf.numPages); }
    await pdf.loadingTask.destroy(); const chars = pages.reduce((s, p) => s + p.length, 0); return { pages, scanned: chars < pages.length * 80 };
  }
  const chunk = (t: string) => { const out: string[] = []; let c = ''; for (const p of t.replace(/\r/g, '').split(/\n{2,}/)) { if (c.length + p.length > 3200 && c) { out.push(c); c = ''; } c += (c ? '\n\n' : '') + p; } if (c.trim()) out.push(c); return out.length ? out : ['']; };
  if (n.endsWith('.docx')) { const m = await import('mammoth'); const r = await (m.default ?? m).extractRawText({ arrayBuffer: await f.arrayBuffer() }); return { pages: chunk(r.value), scanned: false }; }
  if (/\.(txt|md|csv|html?)$/.test(n) || f.type.startsWith('text/')) { let t = await f.text(); if (/\.html?$/.test(n)) { const d = new DOMParser().parseFromString(t, 'text/html'); d.querySelectorAll('script,style').forEach(x => x.remove()); t = d.body.innerText || d.body.textContent || ''; } return { pages: chunk(t), scanned: false }; }
  throw new Error('Use a PDF, Word (.docx), text, Markdown, CSV or HTML file.');
}
