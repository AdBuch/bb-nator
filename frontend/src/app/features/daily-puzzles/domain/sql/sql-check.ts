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

function stripComments(sql: string): string {
  return sql.replace(/--[^\n]*/g, ' ').replace(/\/\*[\s\S]*?\*\//g, ' ');
}

/** Zerlegt in Anweisungen (Semikolons in Zeichenketten werden ignoriert). */
export function splitStatements(sql: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quote: string | null = null;
  for (const ch of stripComments(sql)) {
    if (quote) { cur += ch; if (ch === quote) quote = null; continue; }
    if (ch === "'" || ch === '"') { quote = ch; cur += ch; continue; }
    if (ch === ';') { if (cur.trim()) out.push(cur.trim()); cur = ''; continue; }
    cur += ch;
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

async function runInTx(db: SqlDb, sql: string, readOnly: boolean, check?: string): Promise<QueryResult> {
  await db.exec(readOnly ? 'BEGIN TRANSACTION READ ONLY' : 'BEGIN');
  try {
    const res = await db.exec(sql, { rowMode: 'array' });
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
