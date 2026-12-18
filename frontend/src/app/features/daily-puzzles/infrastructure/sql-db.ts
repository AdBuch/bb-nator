import { SqlDb } from '../domain/sql/sql-check';
import { SQL_SCHEMA, SQL_SEED } from '../domain/sql/sql-dataset';

let dbPromise: Promise<SqlDb> | null = null;

/**
 * Laedt PostgreSQL (PGlite, WebAssembly) erst bei Bedarf und nur im Browser.
 * Die Datenbank lebt im Arbeitsspeicher dieses Tabs; es gehen keine Daten an einen Server.
 */
export function getSqlDb(): Promise<SqlDb> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const { PGlite } = await import('@electric-sql/pglite');
      const base = new URL('pglite/', document.baseURI);
      const [pgliteWasmModule, initdbWasmModule, fsBundle] = await Promise.all([
        WebAssembly.compileStreaming(fetch(new URL('pglite.wasm', base))),
        WebAssembly.compileStreaming(fetch(new URL('initdb.wasm', base))),
        fetch(new URL('pglite.data', base)).then(r => { if (!r.ok) throw new Error('pglite.data nicht gefunden'); return r.blob(); }),
      ]);
      const db = await PGlite.create({ pgliteWasmModule, initdbWasmModule, fsBundle });
      await db.exec(SQL_SCHEMA);
      await db.exec(SQL_SEED);
      return db as unknown as SqlDb;
    })();
    dbPromise.catch(() => { dbPromise = null; });
  }
  return dbPromise;
}
