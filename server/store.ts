// Workspace storage: one SQLite table of JSON documents plus the original uploaded files on disk.
import { DatabaseSync } from 'node:sqlite';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.env.DATA_DIR ?? join(import.meta.dirname, '..', 'data-store'), files = join(dir, 'files');
mkdirSync(files, { recursive: true });
const db = new DatabaseSync(join(dir, 'workspace.db'));
db.exec('PRAGMA journal_mode = WAL; CREATE TABLE IF NOT EXISTS items (col TEXT NOT NULL, id TEXT NOT NULL, json TEXT NOT NULL, updated TEXT NOT NULL, PRIMARY KEY (col, id)) STRICT;');
const q = { list: db.prepare('SELECT json FROM items WHERE col = ? ORDER BY updated'), get: db.prepare('SELECT json FROM items WHERE col = ? AND id = ?'), put: db.prepare('INSERT INTO items VALUES (?, ?, ?, ?) ON CONFLICT (col, id) DO UPDATE SET json = excluded.json, updated = excluded.updated'), del: db.prepare('DELETE FROM items WHERE col = ? AND id = ?') };

export const COLLECTIONS = new Set(['watchlists', 'companies', 'notes', 'documents', 'docpages', 'bookmarks', 'risks', 'groups', 'chats', 'snapshots', 'settings', 'developments', 'activity']);
export const okId = (s: string) => /^[A-Za-z0-9][A-Za-z0-9:_&.-]{0,120}$/.test(s) && !s.includes('..');
export const store = {
  list: (c: string) => `[${(q.list.all(c) as { json: string }[]).map(r => r.json).join(',')}]`,
  get: (c: string, id: string) => (q.get.get(c, id) as { json: string } | undefined)?.json,
  put: (c: string, id: string, json: string) => { q.put.run(c, id, json, new Date().toISOString()); },
  del: (c: string, id: string) => { q.del.run(c, id); },
  putFile: (id: string, b: Uint8Array) => { const p = join(files, id); writeFileSync(`${p}.tmp`, b); renameSync(`${p}.tmp`, p); },
  getFile: (id: string) => (existsSync(join(files, id)) ? readFileSync(join(files, id)) : null),
  delFile: (id: string) => rmSync(join(files, id), { force: true }),
};
