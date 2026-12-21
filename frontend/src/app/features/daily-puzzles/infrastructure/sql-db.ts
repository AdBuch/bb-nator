import { SqlDb } from '../domain/sql/sql-check';
import { SQL_TIMEOUT_MS, WorkerLike, WorkerSqlDb } from './worker-sql-db';

let dbPromise: Promise<SqlDb> | null = null;

/**
 * Laedt PostgreSQL (PGlite, WebAssembly) erst bei Bedarf in einem Web Worker.
 * Die Datenbank lebt im Arbeitsspeicher dieses Tabs; es gehen keine Daten an einen Server.
 * Nach einem Zeitlimit oder Absturz wird beim naechsten Aufruf eine frische Datenbank gestartet.
 */
export function getSqlDb(): Promise<SqlDb> {
  if (!dbPromise) {
    const worker = new Worker(new URL('./sql.worker', import.meta.url), { type: 'module' }) as unknown as WorkerLike;
    const started = WorkerSqlDb.start(worker, document.baseURI, SQL_TIMEOUT_MS, () => { if (dbPromise === started) dbPromise = null; });
    dbPromise = started;
    started.catch(() => { if (dbPromise === started) dbPromise = null; });
  }
  return dbPromise;
}
