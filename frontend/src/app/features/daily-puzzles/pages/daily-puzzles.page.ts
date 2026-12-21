import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';
import { GitGameComponent } from '../components/git-game.component';
import { PromptGameComponent } from '../components/prompt-game.component';
import { SqlGameComponent } from '../components/sql-game.component';
import { GAME_KINDS, GameKind, Progress, currentStreak, dailyNumber, loadProgress, localDayKey, recordSolved, saveProgress, unlockedCount } from '../domain/daily';
import { GIT_PUZZLES } from '../domain/git/git-puzzles';
import { SQL_PUZZLES } from '../domain/sql/sql-puzzles';
import { PROMPT_PUZZLES } from '../domain/prompt/prompt-puzzles';

const PUZZLES: Record<GameKind, readonly { id: number; title: string }[]> = { git: GIT_PUZZLES, sql: SQL_PUZZLES, prompt: PROMPT_PUZZLES };

function storage(): Storage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}

@Component({
  selector: 'app-daily-puzzles',
  imports: [GitGameComponent, SqlGameComponent, PromptGameComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="headline">
      <div>
        <span class="eyebrow">TAGESRÄTSEL</span>
        <h1>Jeden Tag ein Rätsel.</h1>
        <p>Git, SQL und Prompting – vom ersten Commit bis zum interaktiven Rebase, vom ersten SELECT bis zur Fensterfunktion, vom ersten Prompt bis zum datenschutzsicheren Profi-Prompt.</p>
      </div>
    </section>

    <div class="game-tabs" role="tablist" aria-label="Spiel wählen">
      <button type="button" role="tab" [attr.aria-selected]="game()==='git'" [class.selected]="game()==='git'" (click)="select('git')">
        <strong>Daily Rebase</strong><small>Git · {{ solvedCount('git') }}/{{ total('git') }} gelöst · Serie {{ streak('git') }}</small>
      </button>
      <button type="button" role="tab" [attr.aria-selected]="game()==='sql'" [class.selected]="game()==='sql'" (click)="select('sql')">
        <strong>Daily Query</strong><small>SQL · {{ solvedCount('sql') }}/{{ total('sql') }} gelöst · Serie {{ streak('sql') }}</small>
      </button>
      <button type="button" role="tab" [attr.aria-selected]="game()==='prompt'" [class.selected]="game()==='prompt'" (click)="select('prompt')">
        <strong>Daily Prompt</strong><small>Prompting · {{ solvedCount('prompt') }}/{{ total('prompt') }} gelöst · Serie {{ streak('prompt') }}</small>
      </button>
    </div>

    <section class="panel picker">
      <div>
        <strong>Heute: Rätsel #{{ today() }}</strong>
        @if (current() !== today()) { <button type="button" class="link-button" (click)="number.set(today())">zum Tagesrätsel</button> }
        @if (solvedToday(game())) { <span class="soft-label">✓ heute gelöst</span> }
      </div>
      <label>Archiv
        <select #pick (change)="number.set(+pick.value)">
          @for (n of available(); track n.id) {
            <option [value]="n.id" [selected]="n.id === current()">#{{ n.id }} {{ n.title }} {{ isSolved(game(), n.id) ? '✓' : '' }}</option>
          }
        </select>
      </label>
      <label class="practice"><input type="checkbox" [checked]="practice()" (change)="practice.set(!practice())"> Übungsmodus (alle {{ total(game()) }} Rätsel)</label>
    </section>

    @if (game() === 'git') {
      <app-git-game [puzzle]="gitPuzzle()" (solvedChange)="onSolved('git', gitPuzzle().id, $event)" />
    } @else if (game() === 'sql') {
      <app-sql-game [puzzle]="sqlPuzzle()" (solvedChange)="onSolved('sql', sqlPuzzle().id, $event)" />
    } @else {
      <app-prompt-game [puzzle]="promptPuzzle()" (solvedChange)="onSolved('prompt', promptPuzzle().id, $event)" />
    }
    @if(demoShareName() && isSolved(game(),current())) {
      <section class="panel" aria-label="Freiwillige Demo-Freigabe">
        <h2>Ergebnis freiwillig teilen</h2><p>Teile für {{demoShareName()}} nur die Rätselnummer und die Tatsache, dass du dieses Browser-Ergebnis im synthetischen Tagesrückblick zeigen möchtest. Keine Versuche, Spielzeit, Antworten oder Serien. Das Browser-Ergebnis ist keinem echten Konto zugeordnet und wird nicht verifiziert.</p>
        <button type="button" class="primary-button" [disabled]="shareBusy()" (click)="shareCurrent()">Demo-Ergebnis teilen</button>
        <p role="status">{{shareNotice()}}</p>
      </section>
    }
    <p class="small-note privacy-note">Dein Spielfortschritt bleibt lokal, ausser du teilst in der synthetischen Vorschau ausdrücklich ein einzelnes Ergebnis. Es gibt keine Ranglisten und die Rätsel sind kein Kompetenznachweis.</p>
  `,
})
export class DailyPuzzlesPage {
  /** Aktueller Tag; wechselt um Mitternacht und beim Zurückkehren in den Tab (Codex-Review PR #15). */
  private readonly today$ = signal(new Date());
  private get now(): Date { return this.today$(); }
  readonly initialGame = input<GameKind>('git');
  readonly demoShareName=input('');
  readonly shareBusy=input(false);
  readonly shareNotice=input('');
  readonly sharePuzzle=output<{game:GameKind;puzzleId:number}>();
  shareCurrent():void { if(this.demoShareName() && !this.shareBusy() && this.isSolved(this.game(),this.current()))this.sharePuzzle.emit({game:this.game(),puzzleId:this.current()}); }
  readonly game = signal<GameKind>('git');
  ngOnInit(): void { this.game.set(this.initialGame()); }
  readonly practice = signal(false);
  readonly progress = signal<Progress>(loadProgress(storage()));
  private readonly chosen = signal<Record<GameKind, number | null>>({ git: null, sql: null, prompt: null });

  readonly today = computed(() => dailyNumber(this.now, this.total(this.game())));
  readonly current = computed(() => this.chosen()[this.game()] ?? this.today());
  readonly number = {
    set: (n: number) => this.chosen.update(c => ({ ...c, [this.game()]: n })),
  };
  readonly available = computed(() => {
    const list = PUZZLES[this.game()];
    const max = this.practice() ? list.length : unlockedCount(this.now, list.length);
    return list.slice(0, max).map(p => ({ id: p.id, title: p.title }));
  });
  readonly gitPuzzle = computed(() => GIT_PUZZLES[this.chosenFor('git') - 1]);
  readonly sqlPuzzle = computed(() => SQL_PUZZLES[this.chosenFor('sql') - 1]);
  readonly promptPuzzle = computed(() => PROMPT_PUZZLES[this.chosenFor('prompt') - 1]);

  constructor() {
    const refresh = () => this.advanceDay(new Date());
    const timer = setInterval(refresh, 60_000);
    const onVisible = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    });
  }

  /** Neuer Tag: Das gerade offene Rätsel bleibt stehen (kein Verlust laufender Arbeit), das neue Tagesrätsel ist per Link erreichbar. */
  private advanceDay(d: Date): void {
    if (localDayKey(d) === localDayKey(this.today$())) return;
    this.chosen.update(c => Object.fromEntries(GAME_KINDS.map(g => [g, this.chosenFor(g, c)])) as Record<GameKind, number>);
    this.today$.set(d);
  }

  private chosenFor(g: GameKind, c = this.chosen()): number {
    return c[g] ?? dailyNumber(this.now, this.total(g));
  }

  total(g: GameKind): number { return PUZZLES[g].length; }
  select(g: GameKind): void { this.game.set(g); }
  solvedCount(g: GameKind): number { return Object.keys(this.progress()[g].solved).length; }
  streak(g: GameKind): number { return currentStreak(this.progress()[g], this.now); }
  isSolved(g: GameKind, id: number): boolean { return !!this.progress()[g].solved[id]; }
  /** Nur ein heute gelöstes Tagesrätsel zählt (nicht ein früher im Übungsmodus gelöstes). */
  solvedToday(g: GameKind): boolean { return this.progress()[g].lastDailyDay === localDayKey(this.now); }

  onSolved(g: GameKind, id: number, tries: number): void {
    const solvedAt = new Date();
    this.advanceDay(solvedAt);
    const isDaily = id === dailyNumber(solvedAt, this.total(g));
    const next = recordSolved(this.progress(), g, id, tries, solvedAt, isDaily);
    this.progress.set(next);
    saveProgress(storage(), next);
  }
}
