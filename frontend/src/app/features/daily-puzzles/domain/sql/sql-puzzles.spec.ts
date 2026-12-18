import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { SqlDb, TransactionEscapedError, compareResults, runAnswer, runInTx, runReference, splitStatements, validateAnswer } from './sql-check';
import { SQL_SCHEMA, SQL_SEED } from './sql-dataset';
import { SQL_PUZZLES } from './sql-puzzles';

let db: SqlDb;

beforeAll(async () => {
  const pg = new PGlite();
  await pg.exec(SQL_SCHEMA);
  await pg.exec(SQL_SEED);
  db = pg as unknown as SqlDb;
}, 120_000);

describe('sql puzzles', () => {
  it('have unique, consecutive ids', () => {
    expect(SQL_PUZZLES.map(p => p.id)).toEqual(SQL_PUZZLES.map((_, i) => i + 1));
  });

  it('reject transaction control and writes in select puzzles', () => {
    expect(validateAnswer('COMMIT')).not.toBeNull();
    expect(validateAnswer('DELETE FROM ticket')).not.toBeNull();
    expect(validateAnswer("SELECT lehrbeginn, 1 AS alter FROM lernende WHERE vorname = 'x;commit'")).toBeNull();
    expect(validateAnswer('SELECT 1; COMMIT')).not.toBeNull();
    expect(validateAnswer('UPDATE ticket SET punkte = 1', 'dml')).toBeNull();
    // Kommentarzeichen in Literalen duerfen nachfolgende Anweisungen nicht verstecken (Codex-Review PR #15)
    expect(validateAnswer("SELECT '--'; COMMIT; UPDATE ticket SET punkte = 999;", 'dml')).not.toBeNull();
    expect(validateAnswer("SELECT $$--$$; COMMIT", 'dml')).not.toBeNull();
    expect(validateAnswer("SELECT E'\\'--'; COMMIT", 'dml')).not.toBeNull();
    expect(validateAnswer("SELECT '/*'; COMMIT; SELECT '*/'", 'dml')).not.toBeNull();
    expect(splitStatements("SELECT 'a;b' -- x; y\n; SELECT 2")).toEqual(["SELECT 'a;b'", 'SELECT 2']);
  });

  it('every reference solution runs, returns rows and passes as an answer', async () => {
    const problems: string[] = [];
    for (const p of SQL_PUZZLES) {
      try {
        if (p.ordered && !/order\s+by/i.test(p.mode === 'dml' ? p.check ?? '' : p.solution)) problems.push(`#${p.id}: ordered ohne ORDER BY`);
        if (p.mode === 'dml' && !p.check) problems.push(`#${p.id}: dml ohne check`);
        if (!p.hints.length) problems.push(`#${p.id}: keine Hinweise`);
        const expected = await runReference(db, p);
        if (!expected.rows.length) problems.push(`#${p.id}: leeres Ergebnis`);
        const actual = await runAnswer(db, p, p.solution);
        if (!compareResults(actual, expected, !!p.ordered).equal) problems.push(`#${p.id}: Referenz besteht eigenen Vergleich nicht`);
      } catch (e) {
        problems.push(`#${p.id}: ${(e as Error).message}`);
      }
    }
    expect(problems).toEqual([]);
  }, 120_000);

  it('detects an escaped transaction and restores the data', async () => {
    await expect(runInTx(db, 'COMMIT; UPDATE ticket SET punkte = 999', false)).rejects.toBeInstanceOf(TransactionEscapedError);
    const r = await db.exec('SELECT count(*) FROM ticket WHERE punkte = 999', { rowMode: 'array' });
    expect(r[0].rows).toEqual([[0]]);
  }, 60_000);

  it('serializes concurrent transactions on the shared database', async () => {
    const p = SQL_PUZZLES.find(x => x.id === 141)!;
    const [a, b] = await Promise.all([runReference(db, p), runAnswer(db, p, p.solution)]);
    expect(compareResults(b, a, true).equal).toBe(true);
  }, 60_000);

  it('data changes from dml puzzles are rolled back', async () => {
    const before = await db.exec('SELECT count(*) FROM ticket', { rowMode: 'array' });
    for (const p of SQL_PUZZLES.filter(x => x.mode === 'dml')) await runReference(db, p);
    const after = await db.exec('SELECT count(*) FROM ticket', { rowMode: 'array' });
    expect(after[0].rows).toEqual(before[0].rows);
  }, 60_000);
});
