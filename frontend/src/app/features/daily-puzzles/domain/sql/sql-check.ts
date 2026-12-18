import { SQL_SCHEMA, SQL_SEED } from './sql-dataset';

/** Ausfuehren und Vergleichen von SQL-Antworten. Datenbankunabhaengig, damit Tests und UI dieselbe Logik nutzen. */

export interface SqlPuzzle {
  id: number;
  title: string;
  topic: string;
  /** 1 (leicht) bis 5 (Boss) */
  level: number;
  task: string;
  /** Referenzloesung (PostgreSQL). */
  solution: string;
  /** true, wenn die Reihenfolge der Zeilen geprueft wird. */
  ordered?: boolean;
  /** 'dml': Die Antwort veraendert Daten; verglichen wird das Ergebnis von `check`. */
  mode?: 'select' | 'dml';
  check?: string;
  hints: string[];
}

export interface RawResult { fields: { name: string }[]; rows: unknown[][]; }

/** Minimale Schnittstelle zu PGlite (oder einer anderen PostgreSQL-Implementierung). */
export interface SqlDb {
  exec(sql: string, options?: { rowMode?: 'array' | 'object' }): Promise<{ fields: { name: string }[]; rows: unknown[] }[]>;
}

export interface QueryResult { columns: string[]; rows: string[][]; }

export function normalizeValue(v: unknown): string {
  if (v === null || v === undefined) return 'NULL';
  if (v instanceof Date) {
    const iso = v.toISOString();
    return iso.endsWith('T00:00:00.000Z') ? iso.slice(0, 10) : iso;
  }
  if (typeof v === 'number' || typeof v === 'bigint') return formatNumber(Number(v));
  if (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v)) return formatNumber(Number(v));
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

function formatNumber(n: number): string {
  const r = Math.round(n * 10000) / 10000;
  return Object.is(r, -0) ? '0' : String(r);
}

const FORBIDDEN_START = new Set(['begin', 'commit', 'rollback', 'end', 'abort', 'savepoint', 'release', 'start', 'copy', 'vacuum', 'checkpoint', 'listen', 'notify', 'set', 'reset', 'discard', 'load', 'do', 'call', 'prepare', 'execute', 'deallocate', 'lock']);
const READ_START = new Set(['select', 'with', 'values', 'table', '(', 'explain']);

/**
 * Zerlegt SQL in Anweisungen. Kommentare werden entfernt; Zeichenketten ('…', E'…', "…", $tag$…$tag$)
 * bleiben unangetastet, damit weder "--" noch ";" in einem Literal die Erkennung täuschen.
 */
export function splitStatements(sql: string): string[] {
  const out: string[] = [];
  let cur = '';
  let i = 0;
  const n = sql.length;
  while (i < n) {
    const ch = sql[i];
    const next = sql[i + 1];
    if (ch === '-' && next === '-') {
      while (i < n && sql[i] !== '\n') i++;
      cur += ' ';
      continue;
    }
    if (ch === '/' && next === '*') {
      let depth = 1;
      i += 2;
      while (i < n && depth > 0) {
        if (sql[i] === '/' && sql[i + 1] === '*') { depth++; i += 2; }
        else if (sql[i] === '*' && sql[i + 1] === '/') { depth--; i += 2; }
        else i++;
      }
      cur += ' ';
      continue;
    }
    if (ch === "'") {
      const escapes = /[eE]$/.test(cur) && !/[A-Za-z0-9_][eE]$/.test(cur);
      let j = i + 1;
      while (j < n) {
        if (escapes && sql[j] === '\\') { j += 2; continue; }
        if (sql[j] === "'") { if (sql[j + 1] === "'") { j += 2; continue; } break; }
        j++;
      }
      cur += sql.slice(i, j + 1);
      i = j + 1;
      continue;
    }
    if (ch === '"') {
      let j = i + 1;
      while (j < n) { if (sql[j] === '"') { if (sql[j + 1] === '"') { j += 2; continue; } break; } j++; }
      cur += sql.slice(i, j + 1);
      i = j + 1;
      continue;
    }
    if (ch === '$') {
      const m = /^\$([A-Za-z_][A-Za-z0-9_]*)?\$/.exec(sql.slice(i));
      if (m && !/[A-Za-z0-9_]$/.test(cur)) {
        const tag = m[0];
        const close = sql.indexOf(tag, i + tag.length);
        const stop = close < 0 ? n : close + tag.length;
        cur += sql.slice(i, stop);
        i = stop;
        continue;
      }
    }
    if (ch === ';') { if (cur.trim()) out.push(cur.trim()); cur = ''; i++; continue; }
    cur += ch;
    i++;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function firstWord(stmt: string): string {
  const m = /^\s*(\(|[a-z]+)/i.exec(stmt);
  return m ? m[1].toLowerCase() : '';
}

/** Prueft, ob eine Antwort ueberhaupt ausgefuehrt werden darf. Schreibschutz setzt zusaetzlich die Datenbank durch (READ ONLY). */
export function validateAnswer(sql: string, mode: 'select' | 'dml' = 'select'): string | null {
  const statements = splitStatements(sql);
  if (!statements.length) return 'Bitte eine SQL-Abfrage eingeben.';
  for (const st of statements) {
    const w = firstWord(st);
    if (FORBIDDEN_START.has(w)) return 'Transaktions- und Systembefehle sind in den Rätseln nicht erlaubt.';
    if (mode === 'select' && !READ_START.has(w)) return 'Dieses Rätsel braucht nur eine Abfrage (SELECT oder WITH).';
  }
  if (mode === 'select' && statements.length > 1) return 'Bitte nur eine einzige Abfrage abschicken.';
  return null;
}

const TX_MARKER = 'bbnator_puzzle_tx';

/** Wird geworfen, wenn eine Antwort die Übungstransaktion verlassen hat. Die Daten wurden dann neu aufgesetzt. */
export class TransactionEscapedError extends Error {}

/** Setzt die Übungsdatenbank komplett neu auf (Schema und Daten). */
export async function reseed(db: SqlDb): Promise<void> {
  await db.exec('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await db.exec(SQL_SCHEMA);
  await db.exec(SQL_SEED);
}

/**
 * Führt SQL in einer Transaktion aus, die immer zurückgerollt wird.
 * Zweite Verteidigungslinie: Ein SET LOCAL-Marker verschwindet, falls die Transaktion vorzeitig endet.
 * Dann wird die Datenbank neu aufgesetzt und die Antwort abgewiesen.
 */
const locks = new WeakMap<SqlDb, Promise<unknown>>();

/** Serialisiert ganze Transaktionen (inkl. Rollback und Neuaufbau) auf einer gemeinsam genutzten Verbindung. */
function withLock<T>(db: SqlDb, task: () => Promise<T>): Promise<T> {
  const prev = locks.get(db) ?? Promise.resolve();
  const run = prev.then(task, task);
  locks.set(db, run.catch(() => undefined));
  return run;
}

export function runInTx(db: SqlDb, sql: string, readOnly: boolean, check?: string): Promise<QueryResult> {
  return withLock(db, () => runInTxUnlocked(db, sql, readOnly, check));
}

async function runInTxUnlocked(db: SqlDb, sql: string, readOnly: boolean, check?: string): Promise<QueryResult> {
  await db.exec(readOnly ? 'BEGIN TRANSACTION READ ONLY' : 'BEGIN');
  await db.exec(`SET LOCAL application_name = '${TX_MARKER}'`);
  let escaped = false;
  try {
    const res = await db.exec(sql, { rowMode: 'array' });
    const marker = await db.exec("SELECT current_setting('application_name')", { rowMode: 'array' });
    if ((marker[0]?.rows as unknown[][] | undefined)?.[0]?.[0] !== TX_MARKER) {
      escaped = true;
      throw new TransactionEscapedError('Die Antwort hat die Übungstransaktion verlassen. Die Übungsdaten wurden zurückgesetzt.');
    }
    let last = [...res].reverse().find(r => r.fields.length > 0);
    if (check) {
      const c = await db.exec(check, { rowMode: 'array' });
      last = c[c.length - 1];
    }
    if (!last) throw new Error('Die Abfrage liefert keine Tabelle zurück.');
    return {
      columns: last.fields.map(f => f.name),
      rows: (last.rows as unknown[][]).map(r => r.map(normalizeValue)),
    };
  } finally {
    await db.exec('ROLLBACK');
    if (escaped) await reseed(db);
  }
}

export async function runAnswer(db: SqlDb, p: SqlPuzzle, sql: string): Promise<QueryResult> {
  const err = validateAnswer(sql, p.mode ?? 'select');
  if (err) throw new Error(err);
  return runInTx(db, sql, (p.mode ?? 'select') === 'select', p.mode === 'dml' ? p.check : undefined);
}

export async function runReference(db: SqlDb, p: SqlPuzzle): Promise<QueryResult> {
  return runInTx(db, p.solution, (p.mode ?? 'select') === 'select', p.mode === 'dml' ? p.check : undefined);
}

export interface CompareOutcome { equal: boolean; message: string; }

export function compareResults(actual: QueryResult, expected: QueryResult, ordered: boolean): CompareOutcome {
  if (actual.columns.length !== expected.columns.length) {
    return { equal: false, message: `Dein Ergebnis hat ${actual.columns.length} Spalte(n), erwartet sind ${expected.columns.length}.` };
  }
  if (actual.rows.length !== expected.rows.length) {
    return { equal: false, message: `Dein Ergebnis hat ${actual.rows.length} Zeile(n), erwartet sind ${expected.rows.length}.` };
  }
  const key = (r: string[]) => JSON.stringify(r);
  const a = actual.rows.map(key);
  const e = expected.rows.map(key);
  if (ordered) {
    if (a.every((x, i) => x === e[i])) return { equal: true, message: 'Richtig!' };
    const sameSet = [...a].sort().every((x, i) => x === [...e].sort()[i]);
    if (sameSet) return { equal: false, message: 'Die Zeilen stimmen, aber die Reihenfolge noch nicht (ORDER BY?).' };
  } else if ([...a].sort().every((x, i) => x === [...e].sort()[i])) {
    return { equal: true, message: 'Richtig!' };
  }
  // Spaltenreihenfolge vertauscht?
  const perm = (rows: string[][]) => rows.map(r => key([...r].sort())).sort();
  if (JSON.stringify(perm(actual.rows)) === JSON.stringify(perm(expected.rows))) {
    return { equal: false, message: 'Die Werte stimmen, aber die Spalten sind in einer anderen Reihenfolge.' };
  }
  return { equal: false, message: 'Die Werte stimmen noch nicht mit dem erwarteten Ergebnis überein.' };
}
