/// <reference lib="webworker" />
/**
 * PostgreSQL (PGlite) ausserhalb des UI-Threads. Eine endlose Abfrage blockiert so nur diesen Worker,
 * den die Seite nach dem Zeitlimit beendet. Die Daten leben nur im Arbeitsspeicher dieses Workers.
 */
import type { PGlite } from '@electric-sql/pglite';
import { SQL_SCHEMA, SQL_SEED } from '../domain/sql/sql-dataset';
import type { WorkerRequest, WorkerResponse } from './worker-sql-db';

let db: PGlite | null = null;
const reply = (message: WorkerResponse) => postMessage(message);

addEventListener('message', async (event: MessageEvent<WorkerRequest>) => {
  const request = event.data;
  if (request.type === 'init') {
    try {
      const { PGlite } = await import('@electric-sql/pglite');
      const base = new URL('pglite/', request.base);
      const [pgliteWasmModule, initdbWasmModule, fsBundle] = await Promise.all([
        WebAssembly.compileStreaming(fetch(new URL('pglite.wasm', base))),
        WebAssembly.compileStreaming(fetch(new URL('initdb.wasm', base))),
        fetch(new URL('pglite.data', base)).then(r => { if (!r.ok) throw new Error('pglite.data nicht gefunden'); return r.blob(); }),
      ]);
      db = await PGlite.create({ pgliteWasmModule, initdbWasmModule, fsBundle });
      await db.exec(SQL_SCHEMA);
      await db.exec(SQL_SEED);
      reply({ type: 'ready' });
    } catch (e) {
      reply({ type: 'init-error', message: (e as Error).message });
    }
    return;
  }
  if (!db) { reply({ type: 'error', id: request.id, message: 'Die Übungsdatenbank ist noch nicht bereit.' }); return; }
  try {
    const results = await db.exec(request.sql, request.rowMode ? { rowMode: request.rowMode } : undefined);
    reply({ type: 'result', id: request.id, results: results.map(r => ({ fields: r.fields.map(f => ({ name: f.name })), rows: r.rows as unknown[] })) });
  } catch (e) {
    reply({ type: 'error', id: request.id, message: (e as Error).message });
  }
});
