export interface Section { heading: string; paragraphs?: string[]; bullets?: string[]; table?: { head: string[]; rows: (string | number | null)[][] } }
export interface Report { title: string; subtitle: string; sections: Section[] }

export async function save(filename: string, blob: Blob): Promise<void> {
  if (window.claude?.use) { const d = await window.claude.use('downloads').catch(() => null); if (!d) throw new Error('Downloads are not available in this view.'); await d.save({ filename, data: blob }); return; }
  const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(u), 10_000);
}
// The built-in PDF fonts cover Latin-1 only.
const latin = (s: unknown) => String(s ?? '–').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014\u2212]/g, '-').replace(/\u2026/g, '...').replace(/[\u25b2\u25b4]/g, '+').replace(/[^\x20-\x7e\xa0-\xff\n]/g, '');

export async function toPdf(r: Report): Promise<Blob> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const d = new jsPDF({ unit: 'pt', format: 'a4' }), W = d.internal.pageSize.getWidth(), H = d.internal.pageSize.getHeight(), M = 48; let y = 0;
  d.setFillColor(17, 34, 64).rect(0, 0, W, 86, 'F'); d.setTextColor(255).setFont('helvetica', 'bold').setFontSize(17).text(d.splitTextToSize(latin(r.title), W - 2 * M)[0], M, 42); d.setFont('helvetica', 'normal').setFontSize(9).text(latin(r.subtitle), M, 62); y = 112;
  const room = (h: number) => { if (y + h > H - 54) { d.addPage(); y = 54; } };
  const para = (t: string, ind = 0) => { d.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(35, 42, 54); for (const l of d.splitTextToSize(latin(t), W - 2 * M - ind) as string[]) { room(13); d.text(l, M + ind, y); y += 13; } };
  for (const s of r.sections) {
    room(48); d.setFont('helvetica', 'bold').setFontSize(12).setTextColor(17, 34, 64).text(latin(s.heading), M, y); y += 17;
    s.paragraphs?.forEach(p => { para(p); y += 4; }); s.bullets?.forEach(b => { room(13); d.setFillColor(90, 100, 118).circle(M + 3, y - 3, 1.3, 'F'); para(b, 12); y += 2; });
    if (s.table) { autoTable(d, { startY: y, margin: { left: M, right: M, bottom: 54 }, head: [s.table.head.map(latin)], body: s.table.rows.map(x => x.map(latin)), styles: { fontSize: 7.5, cellPadding: 3, textColor: [35, 42, 54], lineColor: [215, 220, 228], lineWidth: { bottom: 0.4 } }, headStyles: { fillColor: [17, 34, 64], textColor: 255 }, theme: 'plain' }); y = (d as any).lastAutoTable.finalY + 8; }
    y += 12;
  }
  const n = d.getNumberOfPages(); for (let i = 1; i <= n; i++) { d.setPage(i).setFontSize(7.5).setTextColor(110, 118, 132).text('Research support, not investment advice. Check figures against the original filings.', M, H - 28); d.text(`${i} / ${n}`, W - M, H - 28, { align: 'right' }); }
  return d.output('blob');
}
export async function toXlsx(r: Report): Promise<Blob> {
  const { default: write } = await import('write-excel-file/browser');
  const cell = (v: string | number | null, bold = false) => (v === null ? null : typeof v === 'number' ? { value: v, type: Number, fontWeight: bold ? ('bold' as const) : undefined } : { value: String(v), type: String, fontWeight: bold ? ('bold' as const) : undefined, wrap: v.length > 60 });
  const used = new Set<string>(), sheets = r.sections.map((s, i) => { let name = s.heading.replace(/[\\/*?:[\]]/g, ' ').slice(0, 28) || `Sheet ${i + 1}`; while (used.has(name)) name = `${name.slice(0, 25)} ${i + 1}`; used.add(name); const data = [[cell(r.title, true)], [cell(r.subtitle)], [], [cell(s.heading, true)], ...(s.paragraphs ?? []).map(p => [cell(p)]), ...(s.bullets ?? []).map(p => [cell(p)]), ...(s.table ? [s.table.head.map(h => cell(h, true)), ...s.table.rows.map(x => x.map(v => cell(v)))] : [])]; const w = Math.max(1, s.table?.head.length ?? 1); return { sheet: name, data, columns: Array.from({ length: w }, (_, j) => ({ width: j === 0 ? (s.table ? 34 : 110) : 18 })) }; });
  const x: any = await (write as any)(sheets); return x instanceof Blob ? x : x.toBlob ? x.toBlob() : x.blob();
}
