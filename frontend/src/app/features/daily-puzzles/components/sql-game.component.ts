import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { QueryResult, SqlDb, SqlPuzzle, compareResults, runAnswer, runReference } from '../domain/sql/sql-check';
import { SQL_SCHEMA } from '../domain/sql/sql-dataset';
import { getSqlDb } from '../infrastructure/sql-db';

interface TableInfo { name: string; columns: string[]; }

function parseSchema(sql: string): TableInfo[] {
  const tables: TableInfo[] = [];
  const re = /CREATE TABLE (\w+) \(([\s\S]*?)\n\);/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(sql))) {
    const columns = m[2].split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('PRIMARY KEY'))
      .map(l => l.replace(/,$/, '').replace(/ REFERENCES (\w+)\(id\)/, ' → $1').replace(/ CHECK .*$/, ''));
    tables.push({ name: m[1], columns });
  }
  return tables;
}

const MAX_ROWS = 200;

@Component({
  selector: 'app-sql-game',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="puzzle-brief panel">
      <div class="brief-head">
        <span class="soft-label">{{ puzzle().topic }} · Stufe {{ puzzle().level }}</span>
        <h2>#{{ puzzle().id }} {{ puzzle().title }}</h2>
      </div>
      <p class="goal"><strong>Aufgabe:</strong> {{ puzzle().task }}</p>
      @if (puzzle().mode === 'dml') { <p class="small-note">Diese Aufgabe verändert Daten. Alles läuft in einer Transaktion und wird danach zurückgerollt.</p> }
      @if (puzzle().ordered) { <p class="small-note">Die Reihenfolge der Zeilen wird geprüft.</p> } @else { <p class="small-note">Die Reihenfolge der Zeilen spielt keine Rolle.</p> }
      @if (solved()) { <div class="success" role="status">Richtig! Gelöst im {{ tries() }}. Versuch.</div> }
    </section>

    <div class="sql-layout">
      <section class="panel sql-editor">
        <label for="sql">Deine Abfrage (PostgreSQL)</label>
        <textarea id="sql" #area rows="8" spellcheck="false" [value]="sql()" (input)="sql.set(area.value)" (keydown)="key($event)" placeholder="SELECT …"></textarea>
        <div class="task-actions game-actions">
          <button type="button" class="primary-button" (click)="execute()" [disabled]="busy()">{{ busy() ? 'Läuft …' : 'Ausführen (Strg+Enter)' }}</button>
          <button type="button" (click)="nextHint()" [disabled]="hintCount() >= puzzle().hints.length">Hinweis ({{ hintCount() }}/{{ puzzle().hints.length }})</button>
          <button type="button" (click)="showSolution.set(!showSolution())" [disabled]="!solved() && tries() < 3">{{ showSolution() ? 'Lösung verbergen' : 'Lösung zeigen' }}</button>
        </div>
        @if (!solved() && tries() < 3) { <p class="small-note">Die Lösung lässt sich nach drei Versuchen anzeigen.</p> }
        @if (status()) { <p class="db-status" role="status">{{ status() }}</p> }
        @if (message(); as m) { <p class="verdict" [class.ok]="solved()" role="status">{{ m }}</p> }
        @if (error()) { <pre class="term-out err">{{ error() }}</pre> }
        @if (expectedShape()) { <p class="small-note">Erwartet: {{ expectedShape() }}</p> }
        @for (h of shownHints(); track $index) { <p class="hint">💡 {{ h }}</p> }
        @if (showSolution()) { <pre class="solution">{{ puzzle().solution }}</pre> }

        @if (result(); as r) {
          <div class="result-wrap">
            <table class="result">
              <caption>{{ r.rows.length }} Zeile(n){{ r.rows.length > maxRows ? ', die ersten ' + maxRows + ' angezeigt' : '' }}</caption>
              <thead><tr>@for (c of r.columns; track $index) { <th scope="col">{{ c }}</th> }</tr></thead>
              <tbody>
                @for (row of r.rows.slice(0, maxRows); track $index) {
                  <tr>@for (v of row; track $index) { <td [class.null]="v === 'NULL'">{{ v }}</td> }</tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>

      <aside class="panel schema">
        <h3>Datenbank</h3>
        <p class="small-note">Fiktive Daten eines Ausbildungsverbunds.</p>
        @for (t of tables; track t.name) {
          <details>
            <summary><code>{{ t.name }}</code></summary>
            <ul>@for (c of t.columns; track c) { <li><code>{{ c }}</code></li> }</ul>
          </details>
        }
      </aside>
    </div>
  `,
})
export class SqlGameComponent {
  readonly puzzle = input.required<SqlPuzzle>();
  readonly solvedChange = output<number>();

  readonly tables = parseSchema(SQL_SCHEMA);
  readonly maxRows = MAX_ROWS;
  readonly sql = signal('');
  readonly busy = signal(false);
  readonly status = signal('');
  readonly result = signal<QueryResult | null>(null);
  readonly error = signal('');
  readonly message = signal('');
  readonly solved = signal(false);
  readonly tries = signal(0);
  readonly hintCount = signal(0);
  readonly showSolution = signal(false);
  readonly expectedShape = signal('');
  /** Referenzergebnis, an das Rätsel gebunden, für das es berechnet wurde. */
  private expected: { id: number; result: QueryResult } | null = null;
  readonly shownHints = computed(() => this.puzzle().hints.slice(0, this.hintCount()));

  constructor() {
    effect(() => {
      this.puzzle();
      this.sql.set('');
      this.result.set(null);
      this.error.set('');
      this.message.set('');
      this.solved.set(false);
      this.tries.set(0);
      this.hintCount.set(0);
      this.showSolution.set(false);
      this.expectedShape.set('');
      this.expected = null;
    });
  }

  key(ev: KeyboardEvent): void {
    if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); void this.execute(); }
  }

  nextHint(): void { this.hintCount.update(n => Math.min(this.puzzle().hints.length, n + 1)); }

  async execute(): Promise<void> {
    if (this.busy() || !this.sql().trim()) return;
    this.busy.set(true);
    this.error.set('');
    this.message.set('');
    let db: SqlDb;
    try {
      this.status.set('Datenbank wird geladen …');
      db = await getSqlDb();
      this.status.set('');
    } catch (e) {
      this.status.set('Die Übungsdatenbank konnte nicht geladen werden: ' + (e as Error).message);
      this.busy.set(false);
      return;
    }
    const p = this.puzzle();
    const answer = this.sql();
    // Wechselt das Rätsel während der Ausführung, wird das Ergebnis verworfen (Codex-Review PR #15).
    const stale = () => this.puzzle() !== p;
    try {
      let expected = this.expected?.id === p.id ? this.expected.result : null;
      if (!expected) {
        expected = await runReference(db, p);
        if (stale()) return;
        this.expected = { id: p.id, result: expected };
      }
      const actual = await runAnswer(db, p, answer);
      if (stale()) return;
      this.result.set(actual);
      this.tries.update(n => n + 1);
      const cmp = compareResults(actual, expected, !!p.ordered);
      this.message.set(cmp.message);
      if (cmp.equal && !this.solved()) { this.solved.set(true); this.solvedChange.emit(this.tries()); }
      if (!cmp.equal) this.expectedShape.set(`${expected.columns.length} Spalte(n), ${expected.rows.length} Zeile(n)`);
    } catch (e) {
      if (stale()) return;
      this.tries.update(n => n + 1);
      this.result.set(null);
      this.error.set((e as Error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
