import Anthropic from '@anthropic-ai/sdk';

export const MODEL = process.env.CLAUDE_MODEL ?? 'claude-opus-5-6';
let client: Anthropic | null = null;
const get = () => (client ??= new Anthropic());

let ready: { ok: boolean; reason?: string; at: number } | null = null;
/** Asks the API rather than reading the environment: the SDK can also use a signed-in CLI profile. */
export async function aiStatus(): Promise<{ ok: boolean; reason?: string }> {
  if (ready && Date.now() - ready.at < (ready.ok ? 30 : 1) * 60_000) return ready;
  try { await get().models.retrieve(MODEL, {}, { timeout: 8000, maxRetries: 0 }); ready = { ok: true, at: Date.now() }; }
  catch (e) { ready = { ok: false, reason: explain(e), at: Date.now() }; }
  return ready;
}
export function explain(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError || (e instanceof Error && /authentication method|apiKey|credentials/i.test(e.message))) return 'No valid Claude credentials. Set ANTHROPIC_API_KEY in .env and restart the server.';
  if (e instanceof Anthropic.PermissionDeniedError) return 'These Claude credentials are not allowed to use this model.';
  if (e instanceof Anthropic.NotFoundError) return `The model ${MODEL} is not available to this account.`;
  if (e instanceof Anthropic.RateLimitError) return 'The Claude rate limit was reached. Wait a minute and try again.';
  if (e instanceof Anthropic.BadRequestError) return `Claude rejected the request: ${e.message.slice(0, 240)}`;
  if (e instanceof Anthropic.APIConnectionError) return 'The Claude API could not be reached from this server.';
  if (e instanceof Anthropic.APIError) return `The Claude API returned an error (${e.status ?? 'unknown'}).`;
  return e instanceof Error ? e.message : 'Unknown error';
}

export interface AskInput { system: string; messages: { role: 'user' | 'assistant'; content: string }[]; schema?: Record<string, unknown>; web?: boolean; effort?: 'low' | 'medium' | 'high' }
export type AskEvent = { type: 'text'; delta: string } | { type: 'status'; text: string } | { type: 'done'; model: string; sources: { url: string; title: string }[]; truncated: boolean } | { type: 'error'; message: string };

export async function* ask(input: AskInput, signal: AbortSignal): AsyncGenerator<AskEvent> {
  const messages: Anthropic.Beta.BetaMessageParam[] = [...input.messages], sources = new Map<string, string>();
  let container: string | undefined;
  try {
    for (let turn = 0; turn < 6; turn++) {
      const stream = get().beta.messages.stream({
        model: MODEL, max_tokens: 64000, system: [{ type: 'text', text: input.system, cache_control: { type: 'ephemeral' } }], messages, thinking: { type: 'adaptive' },
        output_config: { effort: input.effort ?? 'medium', ...(input.schema ? { format: { type: 'json_schema' as const, schema: input.schema } } : {}) },
        ...(input.web && !input.schema ? { tools: [{ type: 'web_search_20260318' as const, name: 'web_search' as const, max_uses: 6 }] } : {}), ...(container ? { container } : {}),
        // A safety refusal is retried on another model inside the same call instead of failing the request.
        betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      }, { signal });
      for await (const e of stream) {
        if (e.type === 'content_block_start' && e.content_block.type === 'server_tool_use') yield { type: 'status', text: 'Searching the web' };
        if (e.type === 'content_block_delta' && e.delta.type === 'text_delta') yield { type: 'text', delta: e.delta.text };
      }
      const m = await stream.finalMessage(); container = m.container?.id ?? container;
      for (const b of m.content) if (b.type === 'web_search_tool_result' && Array.isArray(b.content)) for (const r of b.content) if (r.type === 'web_search_result') sources.set(r.url, r.title);
      if (m.stop_reason === 'pause_turn') { messages.push({ role: 'assistant', content: m.content as Anthropic.Beta.BetaContentBlockParam[] }); continue; }
      if (m.stop_reason === 'refusal') { yield { type: 'error', message: 'Claude declined to answer this request.' }; return; }
      if (m.stop_reason === 'schema_enforcement_failed') { yield { type: 'error', message: 'The model returned malformed data. Try again.' }; return; }
      yield { type: 'done', model: m.model, sources: [...sources].map(([url, title]) => ({ url, title })), truncated: m.stop_reason === 'max_tokens' };
      return;
    }
    yield { type: 'error', message: 'The web search did not finish. Try again with search turned off.' };
  } catch (e) { if (!signal.aborted) yield { type: 'error', message: explain(e) }; }
}
