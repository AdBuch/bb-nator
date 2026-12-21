import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivityPage } from './features/activity/pages/activity.page';
import { ZurichModulePlanComponent } from './features/education-plan/pages/zurich-module-plan.component';
import { EducationPlanPage } from './features/education-plan/pages/education-plan.page';
import { projects } from './features/education-plan/domain/education-plan';
import { WorldHomeComponent } from './features/worlds/components/world-home.component';
import { WorldLabComponent } from './features/worlds/components/world-lab.component';
import { WorldPreviewComponent } from './features/worlds/components/world-preview.component';
import type { WorldAction, PreviewWorld } from './features/worlds/domain/worlds';
import { SessionPage } from './features/identity/pages/session.page';
import { DailyPuzzlesPage } from './features/daily-puzzles/pages/daily-puzzles.page';
import type { GameKind } from './features/daily-puzzles/domain/daily';

import { demoRoadmap, formatEffort, toPlannedMinutes } from './features/demo-planning/domain/planning';

type View = 'home' | 'mentor' | 'learner' | 'raetsel' | 'lab' | 'preview' | 'plan' | 'activity' | 'admin';
type Progress = 'ASSIGNED' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE';
type Evidence = 'MISSING' | 'SUBMITTED' | 'VERIFIED';
interface Learner { id: string; name: string; semester: number; }
interface Task { id: string; learnerId: string; title: string; learningGoal: string; status: Progress; evidence: Evidence; plannedMinutes: number | null; projectKey:string|null; goalCodes:string[]; }
interface UpdateStatus { current: string; latest: string; updateAvailable: boolean; message: string; }

@Component({ selector: 'app-root', imports: [DailyPuzzlesPage, SessionPage, WorldHomeComponent, WorldLabComponent, WorldPreviewComponent, EducationPlanPage, ActivityPage, ZurichModulePlanComponent], templateUrl: './app.html' })
export class App {
  private readonly http = inject(HttpClient);
  readonly view = signal<View>('home');
  readonly game = signal<GameKind>('git');
  readonly preview = signal<PreviewWorld>('ai');
  readonly learners = signal<Learner[]>([]);
  readonly tasks = signal<Task[]>([]);
  readonly taskLoad = signal<'loading'|'ready'|'error'>('loading');
  private reloadSequence=0;
  readonly mode = signal<'loading'|'demo'|'session'|'unavailable'>('loading');
  readonly demoEnabled = signal(false);
  readonly notice = signal('');
  readonly shareBusy=signal(false);
  readonly shareNotice=signal('');
  readonly learnerId = signal('');
  readonly title = signal('');
  readonly plannedHours = signal('');
  readonly projectKey=signal('');
  readonly projects=projects;
  readonly roadmap = demoRoadmap;
  readonly formatEffort = formatEffort;
  readonly goal = signal('Java & Testing');
  readonly updateToken = signal('');
  readonly updateState = signal<UpdateStatus | null>(null);
  readonly updateBusy = signal(false);
  readonly updateNotice = signal('Nur lokal mit scripts/start.sh oder scripts/start.ps1.');
  constructor() { this.reload(); }
  select(v: View): void { this.view.set(v); }
  openWorld(action: WorldAction): void {
    switch(action) {
      case 'git': case 'sql': case 'prompt': this.game.set(action); this.select('raetsel'); break;
      case 'missions': this.select('learner'); break;
      case 'learning': this.select('plan'); break;
      case 'reviews': this.select('mentor'); break;
      case 'smtp': this.select('lab'); break;
      case 'ai': case 'journal': this.preview.set(action); this.select('preview'); break;
    }
  }
  openTasks(): number { return this.mine().filter(t=>t.status!=='DONE').length; }
  reviewTasks(): number { return this.mine().filter(t=>t.status==='IN_REVIEW').length; }
  reload(): void {
    const sequence=++this.reloadSequence;
    this.taskLoad.set('loading');
    this.http.get<Learner[]>('/api/v1/demo/learners').subscribe({
      next: x => {
        if(sequence!==this.reloadSequence)return;
        this.learners.set(x);
        this.demoEnabled.set(true);
        this.mode.set('demo');
        if(!this.learnerId() && x.length) this.learnerId.set(x[0].id);
        this.http.get<Task[]>('/api/v1/demo/tasks').subscribe({
          next: x => {if(sequence===this.reloadSequence){this.tasks.set(x);this.taskLoad.set('ready');}},
          error: () => {if(sequence===this.reloadSequence){this.tasks.set([]);this.taskLoad.set('error');}}
        });
      },
      error: e => {
        if(sequence!==this.reloadSequence)return;
        this.taskLoad.set('error');
        this.demoEnabled.set(false);
        this.learners.set([]);
        this.tasks.set([]);
        this.mode.set(e.status === 401 || e.status === 403 ? 'session' : 'unavailable');
      }
    });
  }
  name(id: string): string { return this.learners().find(x => x.id === id)?.name || 'Unbekannt'; }
  count(id: string): number { return this.tasks().filter(x => x.learnerId === id).length; }
  totalDone(): number { return this.tasks().filter(x => x.status === 'DONE').length; }
  done(id: string): number { return this.tasks().filter(x => x.learnerId === id && x.status === 'DONE').length; }
  currentSemester(): number { return this.learners().find(x=>x.id===this.learnerId())?.semester ?? 0; }
  openMinutes(): number { return this.mine().filter(t=>t.status!=='DONE').reduce((sum,t)=>sum+(t.plannedMinutes??0),0); }
  unestimatedOpen(): number { return this.mine().filter(t=>t.status!=='DONE' && t.plannedMinutes==null).length; }
  mine(): Task[] { return this.tasks().filter(x => x.learnerId === this.learnerId()); }
  create(event: Event): void {
    event.preventDefault();
    if (!this.title().trim() || !this.learnerId()) return;
    let plannedMinutes: number | null;
    try { plannedMinutes = toPlannedMinutes(this.plannedHours()); }
    catch { this.notice.set('Bitte 0.25 bis 40 Stunden in Viertelstunden angeben.'); return; }
    this.http.post('/api/v1/demo/tasks', { learnerId:this.learnerId(),title:this.title().trim(),learningGoal:this.goal(),plannedMinutes,projectKey:this.projectKey()||null })
      .subscribe({next:()=>{this.notice.set('Aufgabe gespeichert.');this.title.set('');this.plannedHours.set('');this.reload();},error:()=>this.notice.set('Speichern fehlgeschlagen.')});
  }
  sharePuzzle(result:{game:GameKind;puzzleId:number}):void {
    if(this.mode()!=='demo'||!this.learnerId()||this.shareBusy())return;
    const learnerId=this.learnerId();
    this.shareBusy.set(true);this.shareNotice.set('');
    this.http.post<{created:boolean}>('/api/v1/demo/activity/game-share',{learnerId,...result}).subscribe({
      next:x=>{this.shareBusy.set(false);this.shareNotice.set(x.created?'Demo-Ergebnis freiwillig geteilt.':'Dieses Demo-Ergebnis wurde bereits geteilt.');},
      error:()=>{this.shareBusy.set(false);this.shareNotice.set('Freigabe nicht bestätigt.');}
    });
  }
  progress(task: Task, status: Progress, evidence: Evidence): void {
    this.http.patch('/api/v1/demo/tasks/'+encodeURIComponent(task.id),{status,evidence})
      .subscribe({next:()=>{this.notice.set('Fortschritt gespeichert.');this.reload();},error:()=>this.notice.set('Statusänderung fehlgeschlagen.')});
  }
  private async updateApi(path: string, method='GET'): Promise<UpdateStatus> {
    const result=await fetch('http://127.0.0.1:8766'+path,{
      method,headers:{'X-Update-Token':this.updateToken()},cache:'no-store'
    });
    if(!result.ok) throw new Error('HTTP '+result.status);
    return await result.json() as UpdateStatus;
  }
  async check(): Promise<void> {
    this.updateBusy.set(true);
    try { const x=await this.updateApi('/check');this.updateState.set(x);this.updateNotice.set(x.message); }
    catch {this.updateNotice.set('Updater nicht erreichbar oder Admin-Token ungültig.');}
    finally {this.updateBusy.set(false);}
  }
  async apply(): Promise<void> {
    if(!this.updateState()?.updateAvailable || !window.confirm('Neue Version installieren und lokale Container neu starten?'))return;
    this.updateBusy.set(true);this.updateNotice.set('Installation läuft …');
    try {const x=await this.updateApi('/apply','POST');this.updateState.set(x);this.updateNotice.set(x.message);
      if (!x.updateAvailable && x.current===x.latest) window.location.reload();
    } catch {this.updateNotice.set('Installation nicht bestätigt. Terminal des Starters überprüfen.');}
    finally {this.updateBusy.set(false);}
  }
}
