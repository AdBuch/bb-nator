import { Component, computed, inject, signal } from '@angular/core';
import {LearningOverviewComponent} from './learning-overview.component';
import {Overview,WorkspaceTarget} from './learning-overview';
import { HttpErrorResponse } from '@angular/common/http';
import { catchError, finalize, map, of, Subscription } from 'rxjs';
import { PilotWorkspaceComponent } from './pilot-workspace.component';
import { SessionApi } from '../infrastructure/session-api';
import { roleView, SessionUser } from '../domain/session';
import { WorldHomeComponent } from '../../worlds/components/world-home.component';
import { WorldLabComponent } from '../../worlds/components/world-lab.component';
import { WorldPreviewComponent } from '../../worlds/components/world-preview.component';
import type { PreviewWorld, WorldAction } from '../../worlds/domain/worlds';
import { DailyPuzzlesPage } from '../../daily-puzzles/pages/daily-puzzles.page';
import type { GameKind } from '../../daily-puzzles/domain/daily';

@Component({
  selector:'app-session-page',
  imports:[LearningOverviewComponent,PilotWorkspaceComponent, DailyPuzzlesPage, WorldHomeComponent, WorldLabComponent, WorldPreviewComponent],
  styleUrl: './session.page.css',
  template: `
    <div [class.shell]="user()!==null" [class.worlds-shell]="user()!==null" [class.session-shell]="user()!==null">
    @if(user();as account){
    <aside class="sidebar session-sidebar" aria-label="Hauptnavigation">
      <div class="brand"><div class="brand-icon" aria-hidden="true">//</div><div><strong>bbnator.</strong><small>Deine Lernplattform</small></div></div>
      <div class="nav-label">DEINE WELTEN</div>
      <nav class="nav" aria-label="Arbeitsbereiche">
        @if(access().mentor||access().learner){
          <button type="button" [class.selected]="view()==='home'" [attr.aria-pressed]="view()==='home'" (click)="select('home')">⌂ <span>Home</span></button>
          <button type="button" [class.selected]="isWorkspace()&&workspaceTab()==='tasks'" [attr.aria-pressed]="isWorkspace()&&workspaceTab()==='tasks'" (click)="openWorkspace('tasks')">⚑ <span>{{access().mentor?'Missionen / Aufgaben':'Meine Missionen'}}</span></button>
          <button type="button" [class.selected]="isWorkspace()&&workspaceTab()==='plan'" [attr.aria-pressed]="isWorkspace()&&workspaceTab()==='plan'" (click)="openWorkspace('plan')">◎ <span>Ausbildungs-Kompass</span></button>
          <button type="button" [class.selected]="isWorkspace()&&workspaceTab()==='feedback'" [attr.aria-pressed]="isWorkspace()&&workspaceTab()==='feedback'" (click)="openWorkspace('feedback')">✦ <span>Reviews & Feedback</span></button>
          <button type="button" [class.selected]="view()==='activity'" [attr.aria-pressed]="view()==='activity'" (click)="select('activity')">◷ <span>Tagesrückblick</span></button>
          <button type="button" [class.selected]="view()==='games'" [attr.aria-pressed]="view()==='games'" (click)="select('games')">⚡ <span>Daily Challenges</span></button>
          <button type="button" [class.selected]="view()==='lab'" [attr.aria-pressed]="view()==='lab'" (click)="openWorld('smtp')">⌘ <span>MailMarmot Lab</span></button>
          <button type="button" [class.selected]="view()==='preview'&&preview()==='journal'" (click)="openWorld('journal')">▤ <span>Dev Journal</span></button>
          <button type="button" [class.selected]="view()==='preview'&&preview()==='ai'" (click)="openWorld('ai')">✧ <span>AI Lab</span></button>
        }
        @if(access().mentor&&access().learner){<button type="button" [class.selected]="view()==='mentor'" (click)="select('mentor')">▦ <span>Berufsbildner</span></button><button type="button" [class.selected]="view()==='learner'" (click)="select('learner')">◇ <span>Mein Lernen</span></button>}
        @if(access().administrator){<button type="button" [class.selected]="view()==='admin'" (click)="select('admin')">⚙ <span>Benutzerverwaltung</span></button>}
        @if(account.roles.includes('BB_LEAD')){<button type="button" [class.selected]="view()==='lead'" (click)="select('lead')">◎ <span>Mentoren zuordnen</span></button>}
        @if(access().auditor){<button type="button" [class.selected]="view()==='audit'" (click)="select('audit')">▤ <span>Audit</span></button>}
      </nav>
      <div class="sidebar-note"><strong>{{account.displayName}}</strong><p>{{account.roles.join(' · ')}}</p><button type="button" [disabled]="busy()" (click)="logout()">Abmelden</button></div>
    </aside>}
    <main class="content" [class.worlds-main]="user()!==null && (view()==='home'||view()==='activity'||isWorkspace())">
      @if(view()!=='home'){<header class="topbar"><span class="eyebrow">BB-NATOR · BERUFSBILDUNG</span><span class="environment">Firmenkonto</span></header>}
      @if (checking()) {
        <p role="status">Sitzung wird geprüft …</p>
      } @else if (user(); as account) {
        @if(notice()){<p role="status" aria-live="polite">{{ notice() }}</p>}
        @if (view()==='home' && (access().mentor || access().learner)) {
          <app-world-home [displayName]="account.displayName" [mentor]="access().mentor" [overview]="overview()" [overviewLoading]="overviewLoading()" [overviewError]="overviewError()" (openTask)="openTarget($event)" (openActivity)="select('activity')" (action)="openWorld($event)" />
          <app-learning-overview [overview]="overview()" [loading]="overviewLoading()" [error]="overviewError()" (open)="openTarget($event)" (retry)="reloadOverview()" />
        } @else if(view()==='activity' && (access().mentor||access().learner)){
          <app-learning-overview [overview]="overview()" [loading]="overviewLoading()" [error]="overviewError()" [activity]="true" [offset]="activityOffset()" (open)="openTarget($event)" (dayChange)="setActivityDay($event)" (pageChange)="activityPage($event)" (retry)="reloadOverview()" />
        } @else if (view()==='lab' && (access().mentor || access().learner)) {
          <app-world-lab (back)="select('home')" />
        } @else if (view()==='preview' && (access().mentor || access().learner)) {
          <app-world-preview [world]="preview()" (back)="select('home')" />
        } @else if (view()==='games' && (access().mentor || access().learner)) {
          <p>Die Rätsel sind lokale Übungen. Auf gemeinsam genutzten Geräten kann der Browser-Übungsstand sichtbar bleiben.</p>
          <app-daily-puzzles [initialGame]="game()" />
        } @else if (view()==='mentor' && access().mentor) {
          <app-pilot-workspace mode="mentor" [section]="workspaceTab()" [targetLearner]="targetLearner()" [targetTask]="targetTask()" (sectionChange)="workspaceTab.set($event)" />
        } @else if (view()==='learner' && access().learner) {
          <app-pilot-workspace mode="learner" [section]="workspaceTab()" [targetLearner]="targetLearner()" [targetTask]="targetTask()" (sectionChange)="workspaceTab.set($event)" />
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
    </main></div>`
})
export class SessionPage {
  private readonly api = inject(SessionApi);
  private overviewRequest?:Subscription;
  readonly overview=signal<Overview|null>(null);
  readonly overviewLoading=signal(false);
  readonly overviewError=signal('');
  readonly activityDay=signal('');
  readonly activityOffset=signal(0);
  readonly targetLearner=signal<string|null>(null);
  readonly targetTask=signal<string|null>(null);
  private clearOverview(){
    this.overviewRequest?.unsubscribe();this.overview.set(null);this.overviewError.set('');this.overviewLoading.set(false);
  }
  reloadOverview(){
    this.clearOverview();
    const view=this.view(),role=this.access();
    if(!this.user()||!(view==='home'||view==='activity')||!(role.mentor||role.learner))return;
    const params:Record<string,string|number>={};
    if(view==='activity'){const day=this.activityDay();if(day)params['day']=day;params['offset']=this.activityOffset();}
    this.overviewLoading.set(true);
    this.overviewRequest=this.api.overview(params).subscribe({next:o=>{this.overview.set(o);this.overviewLoading.set(false);},error:()=>{this.overviewError.set('Lernübersicht zurzeit nicht verfügbar.');this.overviewLoading.set(false);}});
  }
  ngOnDestroy(){this.clearOverview();}
  setActivityDay(day:string){this.activityOffset.set(0);this.activityDay.set(day);this.reloadOverview();}
  activityPage(delta:number){this.activityOffset.update(n=>Math.max(0,n+delta*100));this.reloadOverview();}
  openTarget(target:WorkspaceTarget){
    const a=this.access();if(target.self?!a.learner:!a.mentor)return;
    this.targetLearner.set(target.learnerId);this.targetTask.set(target.taskId??null);this.workspaceTab.set('tasks');this.select(target.self?'learner':'mentor');
  }
  readonly user = signal<SessionUser | null>(null);
  readonly busy = signal(false);
  readonly checking = signal(true);
  readonly notice = signal('');
  readonly view = signal<'home'|'mentor'|'learner'|'games'|'activity'|'lab'|'preview'|'account'|'admin'|'lead'|'audit'>('account');
  readonly workspaceTab=signal<'tasks'|'plan'|'feedback'>('tasks');
  readonly isWorkspace=computed(()=>this.view()==='mentor'||this.view()==='learner');
  openWorkspace(section:'tasks'|'plan'|'feedback'){
    this.targetTask.set(null);
    this.workspaceTab.set(section);
    if(!this.isWorkspace())this.select(this.access().mentor?'mentor':'learner');
  }
  readonly game = signal<GameKind>('git');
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
    this.targetLearner.set(null);this.targetTask.set(null);this.activityDay.set('');this.activityOffset.set(0);
    this.user.set(user);
    const roles = roleView(user.roles);
    this.view.set(roles.mentor || roles.learner ? 'home' : 'account');this.reloadOverview();
  }

  select(view: 'home'|'mentor'|'learner'|'games'|'activity'|'lab'|'preview'|'admin'|'lead'|'audit') {
    const a = this.access();
    if ((view==='admin' && a.administrator) || (view==='lead' && this.user()?.roles.includes('BB_LEAD')) || (view==='audit' && a.auditor) || (view==='mentor' && a.mentor) || (view==='learner' && a.learner) ||
        (['home','games','activity','lab','preview'].includes(view) && (a.learner || a.mentor))) {this.view.set(view);this.reloadOverview();}
  }

  openWorld(action: WorldAction): void {
    const a=this.access();
    if (!a.mentor && !a.learner) return;
    switch(action) {
      case 'git': case 'sql': case 'prompt': this.game.set(action); this.select('games'); break;
      case 'missions': this.openWorkspace('tasks'); break;
      case 'learning': this.openWorkspace('plan'); break;
      case 'reviews': this.openWorkspace('feedback'); break;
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
        this.clearOverview();this.user.set(null);
        this.view.set('account');
        this.notice.set(result === 'expired' ? 'Sitzung bereits beendet.' : 'Abgemeldet.');
      }
    });
  }
}
