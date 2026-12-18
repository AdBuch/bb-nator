import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { GitGameComponent } from '../components/git-game.component';
import { SqlGameComponent } from '../components/sql-game.component';
import { GameKind, Progress, currentStreak, dailyNumber, loadProgress, recordSolved, saveProgress, unlockedCount } from '../domain/daily';
import { GIT_PUZZLES } from '../domain/git/git-puzzles';
import { SQL_PUZZLES } from '../domain/sql/sql-puzzles';

function storage(): Storage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}

@Component({
  selector: 'app-daily-puzzles',
  imports: [GitGameComponent, SqlGameComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="headline">
      <div>
        <span class="eyebrow">TAGESRÄTSEL</span>
        <h1>Jeden Tag ein Rätsel.</h1>
        <p>Git-Challenge und SQL-Challenge – vom ersten Commit bis zum interaktiven Rebase, vom ersten SELECT bis zur Fensterfunktion.</p>
      </div>
    </section>

    <div class="game-tabs" role="tablist" aria-label="Spiel wählen">
      <button type="button" role="tab" [attr.aria-selected]="game()==='git'" [class.selected]="game()==='git'" (click)="select('git')">
        <strong>Daily Rebase</strong><small>Git · {{ solvedCount('git') }}/{{ total('git') }} gelöst · Serie {{ streak('git') }}</small>
      </button>
      <button type="button" role="tab" [attr.aria-selected]="game()==='sql'" [class.selected]="game()==='sql'" (click)="select('sql')">
        <strong>Daily Query</strong><small>SQL · {{ solvedCount('sql') }}/{{ total('sql') }} gelöst · Serie {{ streak('sql') }}</small>
      </button>
    </div>

    <section class="panel picker">
      <div>
        <strong>Heute: Rätsel #{{ today() }}</strong>
        @if (current() !== today()) { <button type="button" class="link-button" (click)="number.set(today())">zum Tagesrätsel</button> }
        @if (isSolved(game(), today())) { <span class="soft-label">✓ heute gelöst</span> }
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
    } @else {
      <app-sql-game [puzzle]="sqlPuzzle()" (solvedChange)="onSolved('sql', sqlPuzzle().id, $event)" />
    }
    <p class="small-note privacy-note">Dein Fortschritt bleibt nur in diesem Browser. Es gibt keine Ranglisten und die Rätsel sind kein Kompetenznachweis.</p>
  `,
})
export class DailyPuzzlesPage {
  private readonly now = new Date();
  readonly game = signal<GameKind>('git');
  readonly practice = signal(false);
  readonly progress = signal<Progress>(loadProgress(storage()));
  private readonly chosen = signal<Record<GameKind, number | null>>({ git: null, sql: null });

  readonly today = computed(() => dailyNumber(this.now, this.total(this.game())));
  readonly current = computed(() => this.chosen()[this.game()] ?? this.today());
  readonly number = {
    set: (n: number) => this.chosen.update(c => ({ ...c, [this.game()]: n })),
  };
  readonly available = computed(() => {
    const list = this.game() === 'git' ? GIT_PUZZLES : SQL_PUZZLES;
    const max = this.practice() ? list.length : unlockedCount(this.now, list.length);
    return list.slice(0, max).map(p => ({ id: p.id, title: p.title }));
  });
  readonly gitPuzzle = computed(() => GIT_PUZZLES[this.chosenFor('git') - 1]);
  readonly sqlPuzzle = computed(() => SQL_PUZZLES[this.chosenFor('sql') - 1]);

  private chosenFor(g: GameKind): number {
    return this.chosen()[g] ?? dailyNumber(this.now, this.total(g));
  }

  total(g: GameKind): number { return g === 'git' ? GIT_PUZZLES.length : SQL_PUZZLES.length; }
  select(g: GameKind): void { this.game.set(g); }
  solvedCount(g: GameKind): number { return Object.keys(this.progress()[g].solved).length; }
  streak(g: GameKind): number { return currentStreak(this.progress()[g], this.now); }
  isSolved(g: GameKind, id: number): boolean { return !!this.progress()[g].solved[id]; }

  onSolved(g: GameKind, id: number, tries: number): void {
    const isDaily = id === dailyNumber(this.now, this.total(g));
    const next = recordSolved(this.progress(), g, id, tries, this.now, isDaily);
    this.progress.set(next);
    saveProgress(storage(), next);
  }
}
