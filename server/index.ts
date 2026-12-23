import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { basicAuth } from 'hono/basic-auth';
import { streamSSE } from 'hono/streaming';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
if (existsSync(join(root, '.env'))) process.loadEnvFile(join(root, '.env'));
const { aiStatus, ask, MODEL } = await import('./ai.ts');
const { COLLECTIONS, okId, store } = await import('./store.ts');
const { data, firstRun, refreshCompany, refreshMacro, refreshUniverse, status } = await import('./live.ts');
const { SourceError } = await import('./connectors/http.ts');

const HOST = process.env.HOST ?? '127.0.0.1', PORT = Number(process.env.PORT ?? 8787), PASSWORD = process.env.ACCESS_PASSWORD, local = ['127.0.0.1', 'localhost', '::1'].includes(HOST);
if (!local && !PASSWORD) { console.error('Refusing to listen on a public interface without ACCESS_PASSWORD. Research notes and uploads would be open to anyone.'); process.exit(1); }

const app = new Hono();
app.use('*', async (c, next) => {
  const host = c.req.header('host') ?? '', origin = c.req.header('origin');
  // Stops other websites, or a hostname pointed at this machine, from using the desk through the browser.
  if (local && !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)) return c.text('Unknown host', 403);
  if (origin && c.req.method !== 'GET' && new URL(origin).host !== host) return c.text('Cross-site request refused', 403);
  await next();
  c.header('X-Content-Type-Options', 'nosniff'); c.header('Referrer-Policy', 'no-referrer'); c.header('X-Frame-Options', 'SAMEORIGIN');
});
if (PASSWORD) app.use('*', basicAuth({ username: process.env.ACCESS_USER ?? 'desk', password: PASSWORD }));

const api = new Hono();
api.get('/status', async c => { const a = await aiStatus(); return c.json({ server: true, ai: a.ok, aiReason: a.reason, model: a.ok ? MODEL : undefined, macro: data.macro.generated, companies: data.companies.generated, universe: data.universe.generated }); });
api.get('/data/macro', c => c.json(data.macro));
api.get('/data/companies', c => c.json(data.companies));
api.get('/data/universe', c => c.json(data.universe));
api.post('/refresh/macro', async c => { if (!status.macroRunning()) void refreshMacro().catch(e => { status.macroErrors = [String(e)]; }); return c.json({ running: true }); });
api.get('/refresh/macro', c => c.json({ running: status.macroRunning(), errors: status.macroErrors, generated: data.macro.generated }));
api.post('/refresh/universe', async c => c.json(await refreshUniverse()));
api.post('/refresh/company/:t', async c => { const t = c.req.param('t'); if (!/^[A-Z0-9&.-]{1,14}$/.test(t)) return c.json({ error: 'Invalid ticker' }, 400); return c.json(await refreshCompany(t, (c.req.query('industry') || undefined) as never)); });

api.use('/store/:col/*', async (c, next) => { if (!COLLECTIONS.has(c.req.param('col')!)) return c.json({ error: 'Unknown collection' }, 404); await next(); });
api.get('/store/:col', c => (COLLECTIONS.has(c.req.param('col')) ? c.body(store.list(c.req.param('col')), 200, { 'Content-Type': 'application/json' }) : c.json({ error: 'Unknown collection' }, 404)));
api.get('/store/:col/:id', c => { const j = okId(c.req.param('id')) ? store.get(c.req.param('col'), c.req.param('id')) : undefined; return j ? c.body(j, 200, { 'Content-Type': 'application/json' }) : c.json({ error: 'Not found' }, 404); });
api.put('/store/:col/:id', bodyLimit({ maxSize: 20 * 1024 * 1024 }), async c => { if (!okId(c.req.param('id'))) return c.json({ error: 'Invalid id' }, 400); const t = await c.req.text(); try { JSON.parse(t); } catch { return c.json({ error: 'Invalid JSON' }, 400); } store.put(c.req.param('col'), c.req.param('id'), t); return c.json({ ok: true }); });
api.delete('/store/:col/:id', c => { if (!okId(c.req.param('id'))) return c.json({ error: 'Invalid id' }, 400); store.del(c.req.param('col'), c.req.param('id')); return c.json({ ok: true }); });
api.put('/files/:id', bodyLimit({ maxSize: 120 * 1024 * 1024 }), async c => { if (!okId(c.req.param('id'))) return c.json({ error: 'Invalid id' }, 400); store.putFile(c.req.param('id'), new Uint8Array(await c.req.arrayBuffer())); return c.json({ ok: true }); });
// Uploaded files are untrusted: only PDFs open inline, everything else downloads.
api.get('/files/:id', c => { const id = c.req.param('id'), f = okId(id) ? store.getFile(id) : null; if (!f) return c.json({ error: 'Not found' }, 404); const pdf = f.subarray(0, 5).toString() === '%PDF-'; return c.body(new Uint8Array(f), 200, { 'Content-Type': pdf ? 'application/pdf' : 'application/octet-stream', 'Content-Disposition': pdf ? 'inline' : 'attachment' }); });
api.delete('/files/:id', c => { if (okId(c.req.param('id'))) store.delFile(c.req.param('id')); return c.json({ ok: true }); });

api.post('/ai', bodyLimit({ maxSize: 6 * 1024 * 1024 }), async c => {
  const b: any = await c.req.json().catch(() => null);
  if (typeof b?.system !== 'string' || !Array.isArray(b.messages) || !b.messages.length || b.messages.some((m: any) => !['user', 'assistant'].includes(m?.role) || typeof m.content !== 'string')) return c.json({ error: 'Invalid request' }, 400);
  return streamSSE(c, async s => { const ctl = new AbortController(); s.onAbort(() => ctl.abort()); for await (const e of ask({ system: b.system, messages: b.messages, schema: b.schema, web: !!b.web, effort: b.effort }, ctl.signal)) await s.writeSSE({ data: JSON.stringify(e) }); });
});
api.notFound(c => c.json({ error: 'Not found' }, 404));
app.route('/api', api);
app.onError((e, c) => { const s = e instanceof SourceError ? e.status : 500; if (s === 500) console.error(e); return c.json({ error: e.message }, s as 500); });

if (existsSync(join(root, 'dist'))) { app.use('*', serveStatic({ root: './dist' })); app.get('*', serveStatic({ path: './dist/index.html' })); }
process.chdir(root);
if (!data.companies.companies.length || !data.universe.rows.length) {
  console.log('First run: fetching company data. This takes up to a minute.');
  const failed = await firstRun(); if (failed.length) console.warn(`Some data could not be fetched and can be added later from search: ${failed.slice(0, 5).join('; ')}${failed.length > 5 ? ` and ${failed.length - 5} more` : ''}`);
}
serve({ fetch: app.fetch, hostname: HOST, port: PORT }, i => console.log(`Market Intelligence desk on http://${local ? 'localhost' : HOST}:${i.port}`));

const hours = Number(process.env.REFRESH_HOURS ?? 0);
if (hours > 0) { const run = () => Promise.allSettled([refreshMacro(), refreshUniverse()]).then(async () => { for (const c of data.companies.companies) await refreshCompany(c.id).catch(() => {}); }); void run(); setInterval(run, hours * 36e5); }
