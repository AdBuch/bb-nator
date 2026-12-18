import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, input, output, signal, viewChild } from '@angular/core';
import { GitEngine } from '../domain/git/git-engine';
import { layoutGraph } from '../domain/git/git-graph';
import { GitPuzzle, GitStep, checkSolved, preparePuzzle } from '../domain/git/puzzle-runner';
import { GitGraphComponent } from './git-graph.component';

interface LogLine { cmd: string; out: string; ok: boolean; }

@Component({
  selector: 'app-git-game',
  imports: [GitGraphComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="puzzle-brief panel">
      <div class="brief-head">
        <span class="soft-label">{{ puzzle().topic }} · Stufe {{ puzzle().level }}</span>
        <h2>#{{ puzzle().id }} {{ puzzle().title }}</h2>
      </div>
      <p>{{ puzzle().story }}</p>
      <p class="goal"><strong>Ziel:</strong> {{ puzzle().goal }}</p>
      @if (solved()) {
        <div class="success" role="status">Geschafft! Gelöst mit {{ commandCount() }} Befehlen (Referenz: {{ par() }}).</div>
      }
    </section>

    <div class="git-layout">
      <section class="panel terminal-panel" aria-label="Terminal">
        <div class="terminal" #terminal tabindex="0" aria-live="polite">
          <div class="term-line muted">Erlaubt: git …, echo "text" &gt; datei, cat, ls, rm. Tipp: "git status", "git log --all".</div>
          @for (l of log(); track $index) {
            <div class="term-line"><span class="prompt">$</span> {{ l.cmd }}</div>
            @if (l.out) { <pre class="term-out" [class.err]="!l.ok">{{ l.out }}</pre> }
          }
        </div>
        @if (todo(); as lines) {
          <form class="todo-editor" (submit)="submitTodo($event)">
            <label for="todo">Interaktiver Rebase – Todo-Liste (oben = ältester Commit)</label>
            <textarea id="todo" #todoArea rows="6" [value]="todoText()" (input)="todoText.set(todoArea.value)" spellcheck="false"></textarea>
            <p class="todo-help">Befehle: pick, reword, edit, squash, fixup, drop. Zeilen umsortieren = Reihenfolge ändern.
              Neue Nachricht mit Pfeil: <code>reword a1b2c3d -&gt; Neue Nachricht</code> (auch bei squash/fixup).</p>
            <div class="task-actions">
              <button type="submit" class="primary-button">Rebase starten</button>
              <button type="button" (click)="abortTodo()">Abbrechen</button>
            </div>
          </form>
        } @else {
          <form class="term-input" (submit)="run($event)">
            <label class="sr-only" for="cmd">Befehl</label>
            <span class="prompt" aria-hidden="true">$</span>
            <input id="cmd" #cmd autocomplete="off" spellcheck="false" [value]="input()" (input)="input.set(cmd.value)" (keydown)="key($event)" placeholder="git status" [disabled]="solved()">
            <button type="submit" class="primary-button" [disabled]="solved()">Ausführen</button>
          </form>
        }
        <div class="task-actions game-actions">
          <button type="button" (click)="check()">Prüfen</button>
          <button type="button" (click)="reset()">Neu starten</button>
          <button type="button" (click)="nextHint()" [disabled]="hintCount() >= puzzle().hints.length">Hinweis ({{ hintCount() }}/{{ puzzle().hints.length }})</button>
          <button type="button" (click)="showSolution.set(!showSolution())" [disabled]="!solved() && checks() < 3">
            {{ showSolution() ? 'Lösung verbergen' : 'Lösung zeigen' }}
          </button>
        </div>
        @if (!solved() && checks() < 3) { <p class="small-note">Die Lösung lässt sich nach drei Prüfversuchen anzeigen.</p> }
        @if (problems().length) {
          <ul class="problems" role="status">@for (p of problems(); track p) { <li>{{ p }}</li> }</ul>
        }
        @for (h of shownHints(); track $index) { <p class="hint">💡 {{ h }}</p> }
        @if (showSolution()) {
          <pre class="solution">{{ solutionText() }}</pre>
        }
      </section>

      <div class="graphs">
        <app-git-graph class="panel" title="Dein Repository" [layout]="current()" />
        <app-git-graph class="panel" title="Ziel" [layout]="goal()" />
        <section class="panel files">
          <h3>Arbeitsverzeichnis</h3>
          <ul>@for (f of files(); track f.name) { <li><code>{{ f.name }}</code> <span>{{ f.preview }}</span></li> } @empty { <li>leer</li> }</ul>
        </section>
      </div>
    </div>
  `,
})
export class GitGameComponent {
  readonly puzzle = input.required<GitPuzzle>();
  readonly solvedChange = output<number>();

  private engine = new GitEngine();
  private goalEngine = new GitEngine();
  private goalPrint = this.goalEngine.fingerprint();
  private readonly version = signal(0);
  readonly log = signal<LogLine[]>([]);
  readonly input = signal('');
  readonly todoText = signal('');
  readonly solved = signal(false);
  readonly checks = signal(0);
  readonly hintCount = signal(0);
  readonly showSolution = signal(false);
  readonly problems = signal<string[]>([]);
  readonly commandCount = signal(0);
  private history: string[] = [];
  private historyPos = 0;
  private readonly terminal = viewChild<ElementRef<HTMLElement>>('terminal');

  readonly current = computed(() => { this.version(); return layoutGraph(this.engine); });
  readonly goal = computed(() => { this.version(); return layoutGraph(this.goalEngine); });
  readonly todo = computed(() => { this.version(); return this.engine.state.pendingTodo?.lines ?? null; });
  readonly files = computed(() => {
    this.version();
    return Object.entries(this.engine.state.work).sort().map(([name, v]) => ({ name, preview: v.length > 60 ? v.slice(0, 57) + '…' : v }));
  });
  readonly shownHints = computed(() => this.puzzle().hints.slice(0, this.hintCount()));
  readonly par = computed(() => this.puzzle().solution.filter(s => typeof s === 'string').length);
  readonly solutionText = computed(() => this.puzzle().solution.map((s: GitStep) => typeof s === 'string' ? '$ ' + s : '# Todo-Liste:\n' + s.todo.map(l => '  ' + l).join('\n')).join('\n'));

  constructor() {
    effect(() => { this.load(this.puzzle()); });
  }

  private load(p: GitPuzzle): void {
    const prepared = preparePuzzle(p);
    this.engine = prepared.start;
    this.goalEngine = prepared.goalEngine;
    this.goalPrint = prepared.goal;
    this.log.set([]);
    this.input.set('');
    this.solved.set(false);
    this.checks.set(0);
    this.hintCount.set(0);
    this.showSolution.set(false);
    this.problems.set([]);
    this.commandCount.set(0);
    this.history = [];
    this.historyPos = 0;
    this.version.update(v => v + 1);
  }

  reset(): void { this.load(this.puzzle()); }

  run(ev: Event): void {
    ev.preventDefault();
    const cmd = this.input().trim();
    if (!cmd) return;
    if (cmd === 'clear') { this.log.set([]); this.input.set(''); return; }
    const r = this.engine.run(cmd);
    this.history.push(cmd);
    this.historyPos = this.history.length;
    this.commandCount.update(n => n + 1);
    this.log.update(l => [...l, { cmd, out: r.output, ok: r.ok }]);
    this.input.set('');
    if (r.todo) this.todoText.set(r.todo.join('\n'));
    this.after();
  }

  submitTodo(ev: Event): void {
    ev.preventDefault();
    const r = this.engine.submitTodo(this.todoText());
    this.log.update(l => [...l, { cmd: '(Todo-Liste gespeichert)', out: r.output, ok: r.ok }]);
    this.after();
  }

  abortTodo(): void {
    const r = this.engine.run('git rebase --abort');
    this.log.update(l => [...l, { cmd: 'git rebase --abort', out: r.output, ok: r.ok }]);
    this.after();
  }

  key(ev: KeyboardEvent): void {
    if (ev.key === 'ArrowUp' && this.historyPos > 0) { this.historyPos--; this.input.set(this.history[this.historyPos]); ev.preventDefault(); }
    if (ev.key === 'ArrowDown') {
      this.historyPos = Math.min(this.history.length, this.historyPos + 1);
      this.input.set(this.history[this.historyPos] ?? '');
      ev.preventDefault();
    }
  }

  check(): void {
    this.checks.update(n => n + 1);
    const r = checkSolved(this.engine, this.goalPrint);
    this.problems.set(r.equal ? [] : r.problems);
    if (r.equal) this.markSolved();
  }

  nextHint(): void { this.hintCount.update(n => Math.min(this.puzzle().hints.length, n + 1)); }

  private after(): void {
    this.version.update(v => v + 1);
    this.problems.set([]);
    if (!this.solved() && checkSolved(this.engine, this.goalPrint).equal) this.markSolved();
    queueMicrotask(() => {
      const el = this.terminal()?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }

  private markSolved(): void {
    if (this.solved()) return;
    this.solved.set(true);
    this.solvedChange.emit(this.checks() + 1);
  }
}
