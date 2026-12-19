import {ChangeDetectionStrategy,Component,computed,effect,inject,input,signal} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {perspectives,upcoming,type Perspective,type PlanningState,type PerspectiveGoal} from '../domain/perspectives';
import type {Goal} from '../domain/education-plan';

@Component({selector:'app-perspectives',changeDetection:ChangeDetectionStrategy.OnPush,templateUrl:'./perspectives.component.html',styleUrl:'./perspectives.component.css'})
export class PerspectivesComponent{
 private readonly http=inject(HttpClient);
 readonly learnerId=input.required<string>();
 readonly referenceGoals=input.required<readonly Goal[]>();
 readonly perspectives=perspectives;
 readonly goals=signal<readonly PerspectiveGoal[]>([]);
 readonly status=signal<'loading'|'ready'|'error'>('loading');
 readonly refresh=signal(0);
 readonly saving=signal(false);
 readonly saveError=signal('');
 readonly active=signal<Perspective|null>(null);
 readonly editing=signal<PerspectiveGoal|null>(null);
 readonly title=signal('');
 readonly reference=signal('');
 readonly date=signal('');
 readonly state=signal<PlanningState>('PLANNED');
 readonly dates=computed(()=>upcoming(this.goals(),new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Zurich',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())));
 constructor(){
   effect(onCleanup=>{
     const learner=this.learnerId();this.refresh();
     this.goals.set([]);this.status.set('loading');
     if(!learner)return;
     const sub=this.http.get<PerspectiveGoal[]>(this.url(learner)).subscribe({next:goals=>{this.goals.set(goals);this.status.set('ready');},error:()=>this.status.set('error')});
     onCleanup(()=>sub.unsubscribe());
   });
   effect(()=>{this.learnerId();this.active.set(null);this.editing.set(null);this.saveError.set('');});
 }
 url(learner:string){return '/api/v1/demo/learners/'+encodeURIComponent(learner)+'/perspectives';}
 rows(p:Perspective){return this.goals().filter(g=>g.perspective===p);}
 stateName(s:PlanningState){return ({PROPOSED:'Vorgeschlagen',PLANNED:'Geplant',ARCHIVED:'Archiviert'})[s];}
 begin(p:Perspective,goal?:PerspectiveGoal){
   if(this.saving())return;
   this.active.set(p);this.editing.set(goal??null);this.title.set(goal?.title??'');this.reference.set(goal?.referenceCode??'');this.date.set(goal?.targetDate??'');this.state.set(goal?.state??'PLANNED');this.saveError.set('');
 }
 cancel(){if(!this.saving()){this.active.set(null);this.editing.set(null);this.saveError.set('');}}
 save(event:Event){
   event.preventDefault();
   const learner=this.learnerId(),perspective=this.active(),editing=this.editing();
   if(!learner||!perspective||!this.title().trim()||this.saving())return;
   const data={perspective,title:this.title().trim(),referenceCode:this.reference()||null,targetDate:this.date()||null,state:this.state(),revision:editing?.revision??null};
   this.saving.set(true);this.saveError.set('');
   const request=editing?this.http.patch(this.url(learner)+'/'+encodeURIComponent(editing.id),data):this.http.post(this.url(learner),data);
   request.subscribe({next:()=>{
     this.saving.set(false);
     if(this.learnerId()===learner){this.cancel();this.refresh.update(i=>i+1);}
   },error:e=>{
     this.saving.set(false);
     if(this.learnerId()===learner)this.saveError.set(e.status===409?'Ziel wurde inzwischen geändert. Bitte neu laden.':'Ziel konnte nicht gespeichert werden.');
   }});
 }
 reload(){if(!this.saving()){this.cancel();this.refresh.update(i=>i+1);}}
}
