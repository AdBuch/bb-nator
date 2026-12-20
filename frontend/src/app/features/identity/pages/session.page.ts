import { Component, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { catchError, finalize, map, of } from 'rxjs';
import { PilotWorkspaceComponent } from './pilot-workspace.component';
import { SessionApi } from '../infrastructure/session-api';
import { roleView, SessionUser } from '../domain/session';
import { WorldHomeComponent } from '../../worlds/components/world-home.component';
import { WorldLabComponent } from '../../worlds/components/world-lab.component';
import { WorldPreviewComponent } from '../../worlds/components/world-preview.component';
import type { PreviewWorld, WorldAction } from '../../worlds/domain/worlds';
import { DailyPuzzlesPage } from '../../daily-puzzles/pages/daily-puzzles.page';

@Component({
  selector:'app-session-page',
  imports:[PilotWorkspaceComponent, DailyPuzzlesPage, WorldHomeComponent, WorldLabComponent, WorldPreviewComponent],
  template: `
    <main class="content" [class.worlds-main]="view()==='home' && user()!==null">
      <header class="topbar"><span class="eyebrow">BB-NATOR · BERUFSBILDUNG</span><span class="environment">Firmenkonto</span></header>
      @if (checking()) {
        <p role="status">Sitzung wird geprüft …</p>
      } @else if (user(); as account) {
        <section class="headline"><div><h1>Willkommen, {{ account.displayName }}</h1>
          <p>{{ account.roles.join(' · ') }}</p></div>
          <button type="button" [disabled]="busy()" (click)="logout()">Abmelden</button>
        </section>
        <p role="status" aria-live="polite">{{ notice() }}</p>
        <nav class="task-actions session-nav" aria-label="Meine Bereiche">
          @if (access().mentor || access().learner) { <button type="button" (click)="select('home')" [attr.aria-pressed]="view()==='home'">⌂ Home</button> }
          @if (access().mentor) { <button type="button" (click)="select('mentor')" [attr.aria-pressed]="view()==='mentor'">Berufsbildner / Praxisbildner</button> }
          @if (access().learner) { <button type="button" (click)="select('learner')" [attr.aria-pressed]="view()==='learner'">Mein Lernen</button> }
          @if (access().mentor || access().learner) { <button type="button" (click)="select('games')" [attr.aria-pressed]="view()==='games'">Tagesrätsel</button> }
          @if(access().administrator){<button type="button" (click)="select('admin')">Benutzerverwaltung</button>}
          @if(account.roles.includes('BB_LEAD')){<button type="button" (click)="select('lead')">Praxisbildner zuordnen</button>}
          @if(access().auditor){<button type="button" (click)="select('audit')">Audit</button>}
        </nav>
        @if (view()==='home' && (access().mentor || access().learner)) {
          <app-world-home [displayName]="account.displayName" [mentor]="access().mentor" (action)="openWorld($event)" />
        } @else if (view()==='lab' && (access().mentor || access().learner)) {
          <app-world-lab (back)="select('home')" />
        } @else if (view()==='preview' && (access().mentor || access().learner)) {
          <app-world-preview [world]="preview()" (back)="select('home')" />
        } @else if (view()==='games' && (access().mentor || access().learner)) {
          <p>Die Rätsel sind lokale Übungen. Auf gemeinsam genutzten Geräten kann der Browser-Übungsstand sichtbar bleiben.</p>
          <app-daily-puzzles [initialGame]="game()" />
        } @else if (view()==='mentor' && access().mentor) {
          <app-pilot-workspace mode="mentor" />
        } @else if (view()==='learner' && access().learner) {
          <app-pilot-workspace mode="learner" />
        } @else if(view()==='admin' && access().administrator) {
          <app-pilot-workspace mode="admin" />
        } @else if(view()==='lead' && account.roles.includes('BB_LEAD')) {
          <app-pilot-workspace mode="lead" />
        } @else if(view()==='audit' && access().auditor) {
          <app-pilot-workspace mode="audit" />
        } @else {
          <section class="panel"><h2>Dein Konto</h2><p>Für deine Rolle ist noch kein Arbeitsbereich freigeschaltet.</p></section>
        }
      } @else {
        <section class="headline"><div><h1>Mit Firmenkonto anmelden</h1><p>Verwende dein bestehendes Firmenlogin (LDAP).</p></div></section>
        <section class="panel">
          <form class="task-form" (submit)="login($event, username.value, password)">
            <label for="login-user">Benutzername</label>
            <input id="login-user" #username autocomplete="username" required maxlength="128" [disabled]="busy()">
            <label for="login-password">Passwort</label>
            <input id="login-password" #password type="password" autocomplete="current-password" required maxlength="256" [disabled]="busy()">
            <button class="primary-button" type="submit" [disabled]="busy()">{{ busy() ? 'Anmeldung läuft …' : 'Anmelden' }}</button>
          </form>
          <p role="status" aria-live="polite">{{ notice() }}</p>
        </section>
      }
    </main>`
})
export class SessionPage {
  private readonly api = inject(SessionApi);
  readonly user = signal<SessionUser | null>(null);
  readonly busy = signal(false);
  readonly checking = signal(true);
  readonly notice = signal('');
  readonly view = signal<'home'|'mentor'|'learner'|'games'|'lab'|'preview'|'account'|'admin'|'lead'|'audit'>('account');
  readonly game = signal<'git'|'sql'>('git');
  readonly preview = signal<PreviewWorld>('ai');
  readonly access = computed(()=>roleView(this.user()?.roles ?? []));

  constructor() {
    this.api.me().pipe(finalize(()=>this.checking.set(false))).subscribe({
      next: u => this.setUser(u),
      error: (e: HttpErrorResponse) => {
        if (e.status !== 401 && e.status !== 403) this.notice.set('Sitzungsprüfung zurzeit nicht möglich.');
      }
    });
  }

  private setUser(user: SessionUser) {
    this.user.set(user);
    const roles = roleView(user.roles);
    this.view.set(roles.mentor || roles.learner ? 'home' : 'account');
  }

  select(view: 'home'|'mentor'|'learner'|'games'|'lab'|'preview'|'admin'|'lead'|'audit') {
    const a = this.access();
    if ((view==='admin' && a.administrator) || (view==='lead' && this.user()?.roles.includes('BB_LEAD')) || (view==='audit' && a.auditor) || (view==='mentor' && a.mentor) || (view==='learner' && a.learner) ||
        (['home','games','lab','preview'].includes(view) && (a.learner || a.mentor))) this.view.set(view);
  }

  openWorld(action: WorldAction): void {
    const a=this.access();
    if (!a.mentor && !a.learner) return;
    switch(action) {
      case 'git': case 'sql': this.game.set(action); this.select('games'); break;
      case 'missions': case 'learning': this.select(a.mentor?'mentor':'learner'); break;
      case 'reviews': this.select(a.mentor?'mentor':'learner'); break;
      case 'smtp': this.select('lab'); break;
      case 'journal': case 'ai': this.preview.set(action); this.select('preview'); break;
    }
  }

  login(event: Event, username: string, field: HTMLInputElement) {
    event.preventDefault();
    if (this.busy() || !username.trim() || !field.value) return;
    const password = field.value;
    field.value = '';
    this.busy.set(true);
    this.notice.set('');
    this.api.login(username.trim(), password).pipe(finalize(()=>this.busy.set(false))).subscribe({
      next: u => this.setUser(u),
      error: (e: HttpErrorResponse) => this.notice.set(e.status===401 || e.status===403
        ? 'Anmeldung abgelehnt. Bitte Zugangsdaten und Freischaltung prüfen.'
        : 'Anmeldung zurzeit nicht verfügbar. Bitte später erneut versuchen.')
    });
  }

  logout() {
    if (this.busy()) return;
    this.busy.set(true);
    this.notice.set('');
    this.api.logout().pipe(
      map(() => 'logged-out' as const),
      catchError((error: HttpErrorResponse) => {
        if (error.status !== 401 && error.status !== 403) return of('unconfirmed' as const);
        // A 403 may also be a CSRF failure. Only clear identity if /me confirms the session is gone.
        return this.api.me().pipe(
          map(() => 'unconfirmed' as const),
          catchError((check: HttpErrorResponse) =>
            of(check.status === 401 || check.status === 403 ? 'expired' as const : 'unconfirmed' as const))
        );
      }),
      finalize(()=>this.busy.set(false))
    ).subscribe(result => {
      if (result === 'unconfirmed') {
        this.notice.set('Abmeldung nicht bestätigt. Bitte erneut versuchen; die Sitzung kann noch aktiv sein.');
      } else {
        this.user.set(null);
        this.view.set('account');
        this.notice.set(result === 'expired' ? 'Sitzung bereits beendet.' : 'Abgemeldet.');
      }
    });
  }
}
