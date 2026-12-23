import type { Backend, ServerStatus } from './store.ts';
export interface Turn { role: 'user' | 'assistant'; content: string }
export interface AskOptions { system: string; messages: Turn[]; web?: boolean; schema?: object; effort?: 'low' | 'medium' | 'high'; onText?: (full: string) => void; onStatus?: (s: string) => void; signal?: AbortSignal }
export interface AskResult { text: string; model: string; sources: { url: string; title: string }[]; truncated: boolean }
export interface AI { available: boolean; reason: string; label: string; web: boolean; maxChars: number; ask(o: AskOptions): Promise<AskResult> }

const none = (reason: string): AI => ({ available: false, reason, label: 'Rules only', web: false, maxChars: 0, ask: async () => { throw new Error(reason); } });

function viaServer(s: ServerStatus): AI {
  if (!s.ai) return none(s.aiReason ?? 'Claude is not connected.');
  return {
    available: true, reason: '', label: s.model ?? 'Claude', web: true, maxChars: 2_000_000,
    async ask(o) {
      const r = await fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ system: o.system, messages: o.messages, web: o.web, schema: o.schema, effort: o.effort }), signal: o.signal });
      if (!r.ok || !r.body) throw new Error((await r.json().catch(() => null))?.error ?? `The server answered ${r.status}`);
      const rd = r.body.pipeThrough(new TextDecoderStream()).getReader(); let buf = '', text = '';
      for (;;) {
        const { value, done } = await rd.read(); buf += value ?? '';
        let i; while ((i = buf.indexOf('\n\n')) >= 0) { const line = buf.slice(0, i).split('\n').find(l => l.startsWith('data:')); buf = buf.slice(i + 2); if (!line) continue; const e = JSON.parse(line.slice(5)); if (e.type === 'text') { text += e.delta; o.onText?.(text); } else if (e.type === 'status') o.onStatus?.(e.text); else if (e.type === 'error') throw new Error(e.message); else if (e.type === 'done') return { text, model: e.model, sources: e.sources, truncated: e.truncated }; }
        if (done) throw new Error('The connection closed before the answer finished.');
      }
    },
  };
}

const WHY: Record<string, string> = { not_granted: 'Permission to use Claude was not given for this page.', sampling_disabled: 'Claude is not available for this account.', rate_limited: 'Your Claude usage limit was reached. Try again later.', refused: 'Claude declined this request.', prompt_too_large: 'There was too much text for one request. Choose fewer documents or companies.', session_expired: 'Sign in to Claude again.', invalid_json: 'The reply was not usable data. Try again.', cancelled: 'Stopped.' };
async function viaPage(): Promise<AI> {
  const sample = await window.claude!.use('sample').catch(() => null); if (!sample) return none('Claude is not available on this page view.');
  const lim = await sample.limits().catch(() => null);
  return {
    available: true, reason: '', label: 'Claude, on your account', web: !!lim?.webSearch, maxChars: 190_000,
    async ask(o) {
      const input = [{ role: 'user', content: o.system + (o.schema ? `\n\nReply with only one JSON value that matches this JSON Schema:\n${JSON.stringify(o.schema)}` : '') }, ...o.messages];
      try { const r = await sample(input, { cache: false, signal: o.signal, onText: ({ text }: { text: string }) => o.onText?.(text), ...(o.web && lim?.webSearch ? { webSearch: true } : {}) }); return { text: r.text, model: r.modelApplied ?? 'Claude', sources: r.sources ?? [], truncated: r.truncated }; }
      catch (e: any) { throw new Error(WHY[e?.code] ?? 'Claude could not finish the answer. Try again.'); }
    },
  };
}
export const connectAI = async (b: Backend, s: ServerStatus | null): Promise<AI> => (window.claude?.use ? viaPage() : s && b.kind === 'server' ? viaServer(s) : none('This copy runs without a server, so Claude is not connected. Start the server and set ANTHROPIC_API_KEY.'));

export function parseJson<T>(t: string): T { const s = t.replace(/^\s*```(?:json)?|```\s*$/g, ''), a = s.search(/[[{]/), b = Math.max(s.lastIndexOf('}'), s.lastIndexOf(']')); if (a < 0 || b < a) throw new Error('The reply was not usable data. Try again.'); try { return JSON.parse(s.slice(a, b + 1)); } catch { throw new Error('The reply was cut short or malformed. Try again.'); } }
