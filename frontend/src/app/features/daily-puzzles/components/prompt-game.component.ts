import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { DEFAULT_MIN_WORDS, PromptEvaluation, PromptPuzzle, countWords, evaluatePrompt } from '../domain/prompt/prompt-check';

@Component({
  selector: 'app-prompt-game',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="puzzle-brief panel">
      <div class="brief-head">
        <span class="soft-label">{{ puzzle().topic }} · Stufe {{ puzzle().level }}</span>
        <h2>#{{ puzzle().id }} {{ puzzle().title }}</h2>
      </div>
      <p>{{ puzzle().story }}</p>
      <p class="goal"><strong>Aufgabe:</strong> {{ puzzle().goal }}</p>
      @if (puzzle().material; as material) {
        <figure class="prompt-material">
          <figcaption>Material aus der Situation – übernimm nur, was die KI wirklich braucht.</figcaption>
          <pre>{{ material }}</pre>
        </figure>
      }
      @if (solved()) { <div class="success" role="status">Gut gebaut! Gelöst im {{ tries() }}. Versuch.</div> }
    </section>

    <section class="panel sql-editor">
      <label for="prompt">Dein Prompt</label>
      <textarea id="prompt" #area rows="9" [value]="prompt()" (input)="prompt.set(area.value)" (keydown)="key($event)"
        placeholder="Beschreibe Kontext, Ziel, Material, Format und Grenzen …"></textarea>
      <p class="small-note">{{ words() }} Wörter · mindestens {{ minWords() }}</p>
      <div class="task-actions game-actions">
        <button type="button" class="primary-button" (click)="check()" [disabled]="!prompt().trim()">Prüfen (Strg+Enter)</button>
        <button type="button" (click)="nextHint()" [disabled]="hintCount() >= puzzle().hints.length">Hinweis ({{ hintCount() }}/{{ puzzle().hints.length }})</button>
        <button type="button" (click)="showExample.set(!showExample())" [disabled]="!solved() && tries() < 3">{{ showExample() ? 'Beispiel verbergen' : 'Beispiel zeigen' }}</button>
      </div>
      @if (!solved() && tries() < 3) { <p class="small-note">Ein Beispiel-Prompt lässt sich nach drei Versuchen anzeigen.</p> }
      @for (h of shownHints(); track $index) { <p class="hint">💡 {{ h }}</p> }

      @if (result(); as r) {
        <h3>Prüfung</h3>
        <ul class="prompt-checklist">
          @for (c of r.criteria; track c.label) {
            <li [class.ok]="c.passed"><strong>{{ c.passed ? '✓' : '✗' }} {{ c.label }}</strong>@if (!c.passed) { <span> – {{ c.why }}</span> }</li>
          }
          <li [class.ok]="r.words >= r.minWords"><strong>{{ r.words >= r.minWords ? '✓' : '✗' }} Genug Kontext</strong>@if (r.words < r.minWords) { <span> – Ein Prompt mit weniger als {{ r.minWords }} Wörtern lässt der KI zu viel Raum zum Raten.</span> }</li>
          @if (r.copiedTask) { <li><strong>✗ Eigene Worte</strong><span> – Der Aufgabentext beschreibt, was gefragt ist. Formuliere den Prompt selbst.</span></li> }
        </ul>
        @if (r.leaks.length) {
          <div class="prompt-leaks" role="alert">
            <strong>Datenschutz: Das gehört nicht in einen Prompt</strong>
            <ul>@for (l of r.leaks; track l.label) { <li><strong>{{ l.label }}</strong> – {{ l.why }}</li> }</ul>
          </div>
        }
      }
      @if (showExample()) { <pre class="solution">{{ puzzle().example }}</pre> }
      <p class="small-note">Geprüft wird lokal, ob dein Prompt die verlangten Bausteine enthält. Es wird nichts an eine KI geschickt, und die Prüfung sagt nichts darüber, wie gut eine KI antworten würde.</p>
    </section>
  `,
  styles: [`
    .prompt-material { margin: 0; }
    .prompt-material pre { white-space: pre-wrap; }
    .prompt-checklist { list-style: none; padding: 0; display: grid; gap: .35rem; }
    .prompt-checklist li { padding: .4rem .6rem; border-radius: .5rem; background: color-mix(in srgb, currentColor 6%, transparent); }
    .prompt-checklist li.ok { opacity: .8; }
    .prompt-leaks { border: 2px solid #b3261e; border-radius: .6rem; padding: .6rem .8rem; margin-top: .6rem; }
  `],
})
export class PromptGameComponent {
  readonly puzzle = input.required<PromptPuzzle>();
  readonly solvedChange = output<number>();

  readonly prompt = signal('');
  readonly result = signal<PromptEvaluation | null>(null);
  readonly solved = signal(false);
  readonly tries = signal(0);
  readonly hintCount = signal(0);
  readonly showExample = signal(false);
  readonly words = computed(() => countWords(this.prompt()));
  readonly minWords = computed(() => this.puzzle().minWords ?? DEFAULT_MIN_WORDS);
  readonly shownHints = computed(() => this.puzzle().hints.slice(0, this.hintCount()));

  constructor() {
    effect(() => {
      this.puzzle();
      this.prompt.set('');
      this.result.set(null);
      this.solved.set(false);
      this.tries.set(0);
      this.hintCount.set(0);
      this.showExample.set(false);
    });
  }

  key(ev: KeyboardEvent): void {
    if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); this.check(); }
  }

  nextHint(): void { this.hintCount.update(n => Math.min(this.puzzle().hints.length, n + 1)); }

  check(): void {
    if (!this.prompt().trim()) return;
    const evaluation = evaluatePrompt(this.puzzle(), this.prompt());
    this.result.set(evaluation);
    this.tries.update(n => n + 1);
    if (evaluation.solved && !this.solved()) {
      this.solved.set(true);
      this.solvedChange.emit(this.tries());
    }
  }
}
