export const DASH = '–';
export function money(x: number | null | undefined, cur = 'RM'): string {
  if (x == null || !Number.isFinite(x)) return DASH;
  const a = Math.abs(x), s = x < 0 ? '-' : '';
  const n = a >= 1e9 ? `${(a / 1e9).toFixed(a >= 1e11 ? 0 : a >= 1e10 ? 1 : 2)} bn` : a >= 1e6 ? `${(a / 1e6).toFixed(a >= 1e8 ? 0 : 1)} m` : a >= 1e3 ? `${(a / 1e3).toFixed(0)}k` : a.toFixed(0);
  return `${s}${cur}${n}`;
}
export const curOf = (c: { currency: string }) => (c.currency === 'MYR' ? 'RM' : `${c.currency} `);
export const pct = (x: number | null | undefined, d = 1) => (x == null || !Number.isFinite(x) ? DASH : `${x.toFixed(d)}%`);
export const signed = (x: number | null | undefined, d = 1, suffix = '%') => (x == null || !Number.isFinite(x) ? DASH : `${x > 0 ? '+' : ''}${x.toFixed(d)}${suffix}`);
export const num = (x: number | null | undefined, d = 2) => (x == null || !Number.isFinite(x) ? DASH : x.toLocaleString('en-MY', { minimumFractionDigits: d, maximumFractionDigits: d }));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function date(iso?: string | null): string {
  const m = /^(\d{4})(?:-(\d\d))?(?:-(\d\d))?/.exec(iso ?? ''); if (!m) return 'date not given';
  return [m[3] && String(+m[3]), m[2] && MON[+m[2] - 1], m[1]].filter(Boolean).join(' ');
}
/** Label an observation by its natural period: "Q3 2026", "Nov 2026", "2025", or the full date. */
export function periodOf(iso: string, freq: string): string {
  const [y, m] = iso.split('-');
  return freq === 'quarterly' ? `Q${Math.ceil(+m / 3)} ${y}` : freq === 'monthly' ? `${MON[+m - 1]} ${y}` : freq === 'annual' ? y : date(iso);
}
export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
export const daysSince = (iso: string) => Math.floor((Date.now() - Date.parse(iso)) / 864e5);
