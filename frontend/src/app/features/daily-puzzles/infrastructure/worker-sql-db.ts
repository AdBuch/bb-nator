import { SqlDb } from '../domain/sql/sql-check';

/** Obergrenze fuer eine einzelne Anweisung. PGlite kennt kein wirksames statement_timeout. */
export const SQL_TIMEOUT_MS = 5000;

/** Wird geworfen, wenn eine Abfrage zu lange laeuft. Die Uebungsdatenbank startet danach neu. */
export class SqlTimeoutError extends Error {
  constructor(seconds: number) {
    super(`Die Abfrage lief länger als ${seconds} Sekunden und wurde abgebrochen. `
      + 'Prüfe Endlosschleifen (z. B. WITH RECURSIVE ohne Abbruchbedingung) oder sehr grosse Kreuzprodukte. Die Übungsdaten werden neu geladen.');
  }
}

export type WorkerRequest =
  | { type: 'init'; base: string }
  | { type: 'exec'; id: number; sql: string; rowMode?: 'array' | 'object' };

export type WorkerResponse =
  | { type: 'ready' }
  | { type: 'init-error'; message: string }
  | { type: 'result'; id: number; results: { fields: { name: string }[]; rows: unknown[] }[] }
  | { type: 'error'; id: number; message: string };

/** Das, was wir von einem Web Worker brauchen; in Tests durch eine Attrappe ersetzbar. */
export interface WorkerLike {
  postMessage(message: WorkerRequest): void;
  terminate(): void;
  onmessage: ((event: { data: WorkerResponse }) => void) | null;
  onerror: ((event: unknown) => void) | null;
}

interface Pending { resolve: (r: { fields: { name: string }[]; rows: unknown[] }[]) => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout>; }

/**
 * PostgreSQL (PGlite) in einem eigenen Worker. Haengt eine Anweisung laenger als das Zeitlimit,
 * wird der Worker beendet; jede weitere Anfrage an diese Instanz schlaegt sofort fehl.
 * Der Aufrufer holt sich danach eine neue Instanz mit frischen Uebungsdaten.
 */
export class WorkerSqlDb implements SqlDb {
  private nextId = 1;
  private readonly pending = new Map<number, Pending>();
  private failure: Error | null = null;

  private constructor(private readonly worker: WorkerLike, private readonly timeoutMs: number, private readonly onDead: () => void) {
    worker.onmessage = event => this.receive(event.data);
    worker.onerror = () => this.fail(new Error('Die Übungsdatenbank ist abgestürzt und wird neu geladen.'));
  }

  /** Startet den Worker und wartet, bis Schema und Daten geladen sind. */
  static start(worker: WorkerLike, base: string, timeoutMs: number, onDead: () => void, initTimeoutMs = 60_000): Promise<WorkerSqlDb> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { worker.terminate(); reject(new Error('Die Übungsdatenbank hat nicht rechtzeitig gestartet.')); }, initTimeoutMs);
      worker.onmessage = event => {
        clearTimeout(timer);
        if (event.data.type === 'ready') resolve(new WorkerSqlDb(worker, timeoutMs, onDead));
        else { worker.terminate(); reject(new Error(event.data.type === 'init-error' ? event.data.message : 'Unerwartete Antwort der Übungsdatenbank.')); }
      };
      worker.onerror = () => { clearTimeout(timer); worker.terminate(); reject(new Error('Die Übungsdatenbank konnte nicht gestartet werden.')); };
      worker.postMessage({ type: 'init', base });
    });
  }

  exec(sql: string, options?: { rowMode?: 'array' | 'object' }): Promise<{ fields: { name: string }[]; rows: unknown[] }[]> {
    if (this.failure) return Promise.reject(this.failure);
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => this.fail(new SqlTimeoutError(this.timeoutMs / 1000)), this.timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      this.worker.postMessage({ type: 'exec', id, sql, rowMode: options?.rowMode });
    });
  }

  private receive(message: WorkerResponse): void {
    if (message.type !== 'result' && message.type !== 'error') return;
    const entry = this.pending.get(message.id);
    if (!entry) return;
    this.pending.delete(message.id);
    clearTimeout(entry.timer);
    if (message.type === 'result') entry.resolve(message.results);
    else entry.reject(new Error(message.message));
  }

  private fail(error: Error): void {
    if (this.failure) return;
    this.failure = error;
    this.worker.terminate();
    for (const entry of this.pending.values()) { clearTimeout(entry.timer); entry.reject(error); }
    this.pending.clear();
    this.onDead();
  }
}
