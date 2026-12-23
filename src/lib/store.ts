// Where the workspace lives. Three interchangeable backends:
//  server   – SQLite and files on the machine running the desk (the full product)
//  artifact – the viewer's private storage when the desk is opened as a Claude page
//  browser  – IndexedDB, when only the static files are available
export type Col = 'watchlists' | 'companies' | 'notes' | 'documents' | 'docpages' | 'bookmarks' | 'risks' | 'groups' | 'chats' | 'snapshots' | 'settings' | 'developments' | 'activity';
export interface Backend {
  kind: 'server' | 'artifact' | 'browser';
  list<T>(c: Col): Promise<T[]>; get<T>(c: Col, id: string): Promise<T | null>; put(c: Col, id: string, v: unknown): Promise<void>; del(c: Col, id: string): Promise<void>;
  putFile(id: string, b: Blob): Promise<void>; getFile(id: string): Promise<Blob | null>; delFile(id: string): Promise<void>;
}

async function call(path: string, init?: RequestInit) {
  const r = await fetch(`/api${path}`, init);
  if (!r.ok) throw new Error((await r.json().catch(() => null))?.error ?? `The server answered ${r.status}`);
  return r;
}
const server: Backend = {
  kind: 'server',
  list: async c => (await call(`/store/${c}`)).json(),
  get: async (c, id) => { const r = await fetch(`/api/store/${c}/${encodeURIComponent(id)}`); return r.ok ? r.json() : null; },
  put: async (c, id, v) => { await call(`/store/${c}/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(v), headers: { 'Content-Type': 'application/json' } }); },
  del: async (c, id) => { await call(`/store/${c}/${encodeURIComponent(id)}`, { method: 'DELETE' }); },
  putFile: async (id, b) => { await call(`/files/${encodeURIComponent(id)}`, { method: 'PUT', body: b }); },
  getFile: async id => { const r = await fetch(`/api/files/${encodeURIComponent(id)}`); return r.ok ? r.blob() : null; },
  delFile: async id => { await call(`/files/${encodeURIComponent(id)}`, { method: 'DELETE' }); },
};

const open = () => new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open('market-intel', 1); r.onupgradeneeded = () => { r.result.createObjectStore('items'); r.result.createObjectStore('files'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
let idb: Promise<IDBDatabase> | null = null;
const memory = new Map<string, unknown>();
async function tx<T>(s: 'items' | 'files', mode: IDBTransactionMode, f: (o: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await (idb ??= open());
  return new Promise((ok, no) => { const t = d.transaction(s, mode), r = f(t.objectStore(s)); t.oncomplete = () => ok(r.result); t.onerror = () => no(t.error); t.onabort = () => no(t.error); });
}
/** Browsers can block IndexedDB; the desk then runs from memory and says so. */
export let volatile = false;
const safe = async <T>(f: () => Promise<T>, g: () => T): Promise<T> => { if (!volatile) try { return await f(); } catch (e) { if (!/IDB|IndexedDB|denied|insecure|open/i.test(String(e))) throw e; volatile = true; } return g(); };
const browser: Backend = {
  kind: 'browser',
  list: c => safe(() => tx('items', 'readonly', o => o.getAll(IDBKeyRange.bound(`${c}/`, `${c}/\uffff`))) as Promise<any[]>, () => [...memory].filter(([k]) => k.startsWith(`${c}/`)).map(([, v]) => v) as any[]),
  get: (c, id) => safe(async () => ((await tx('items', 'readonly', o => o.get(`${c}/${id}`))) as any) ?? null, () => (memory.get(`${c}/${id}`) as any) ?? null),
  put: (c, id, v) => safe(async () => { await tx('items', 'readwrite', o => o.put(structuredClone(v), `${c}/${id}`)); }, () => { memory.set(`${c}/${id}`, v); }),
  del: (c, id) => safe(async () => { await tx('items', 'readwrite', o => o.delete(`${c}/${id}`)); }, () => { memory.delete(`${c}/${id}`); }),
  putFile: (id, b) => safe(async () => { await tx('files', 'readwrite', o => o.put(b, id)); }, () => { memory.set(`f/${id}`, b); }),
  getFile: id => safe(async () => ((await tx('files', 'readonly', o => o.get(id))) as Blob) ?? null, () => (memory.get(`f/${id}`) as Blob) ?? null),
  delFile: id => safe(async () => { await tx('files', 'readwrite', o => o.delete(id)); }, () => { memory.delete(`f/${id}`); }),
};

const key = (id: string) => id.replace(/[^A-Za-z0-9-]/g, c => `_${c.charCodeAt(0).toString(16)}_`);
function artifact(db: any, uid: string): Backend {
  const col = (c: Col) => db.collection(`data/users/${uid}/lists/${c}`);
  return {
    ...browser, kind: 'artifact', // original files stay in this browser; everything else follows the account
    list: async c => (await col(c).get()).docs.map((d: any) => JSON.parse(d.data().json)),
    get: async (c, id) => { const s = await col(c).doc(key(id)).get(); return s.exists ? JSON.parse(s.data().json) : null; },
    put: async (c, id, v) => { await col(c).doc(key(id)).set({ json: JSON.stringify(v) }); },
    del: async (c, id) => { await col(c).doc(key(id)).delete(); },
  };
}

export interface ServerStatus { ai: boolean; aiReason?: string; model?: string; macro: string; companies: string; universe: string }
export async function connect(): Promise<{ backend: Backend; status: ServerStatus | null }> {
  if (window.claude?.use) {
    const limit = <T,>(p: Promise<T>) => Promise.race([p, new Promise<null>(r => setTimeout(() => r(null), 12_000))]);
    try { const [db, user] = await Promise.all([limit(window.claude.use('db')), limit(window.claude.use('user'))]); const uid = user ? await limit((user as any).id()) : null; if (db && uid) return { backend: artifact(db, String(uid)), status: null }; } catch { /* storage not granted: keep working in this browser */ }
    return { backend: browser, status: null };
  }
  try { const r = await fetch('/api/status', { signal: AbortSignal.timeout(12_000) }); if (r.ok && r.headers.get('content-type')?.includes('json')) { const s = await r.json(); if (s.server) return { backend: server, status: s }; } } catch { /* no server */ }
  return { backend: browser, status: null };
}
