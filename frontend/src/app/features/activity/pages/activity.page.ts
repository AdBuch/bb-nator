import {ChangeDetectionStrategy,Component,computed,effect,inject,input,signal} from '@angular/core';
import {HttpClient,HttpParams} from '@angular/common/http';
import {swissDay,filterActivities,eventTime,sourceLabels,originLabels,type ActivityEvent,type ActivityFilter,type ActivityLearner} from '../domain/activity';
@Component({selector:'app-activity-page',changeDetection:ChangeDetectionStrategy.OnPush,templateUrl:'./activity.page.html',styleUrl:'./activity.page.css'})
export class ActivityPage {
 private readonly http=inject(HttpClient);
 readonly learners=input.required<readonly ActivityLearner[]>();
 readonly day=signal(swissDay(new Date()));
 readonly learner=signal('');
 readonly filter=signal<ActivityFilter>('ALL');
 readonly events=signal<ActivityEvent[]|null>(null);
 readonly error=signal('');
 readonly refresh=signal(0);
 readonly filtered=computed(()=>filterActivities(this.events()??[],this.filter()));
 readonly sourceLabels=sourceLabels; readonly originLabels=originLabels; readonly eventTime=eventTime;
 readonly filters:readonly {key:ActivityFilter;label:string}[]=[{key:'ALL',label:'Alle Ereignisse'},{key:'BBNATOR',label:'Aufgaben & Reviews'},{key:'EXTERNAL',label:'Externe Systeme'},{key:'GAMES',label:'Lernspiele'}];
 readonly taskCount=computed(()=>filterActivities(this.events()??[],'BBNATOR').length);
 readonly externalCount=computed(()=>filterActivities(this.events()??[],'EXTERNAL').length);
 readonly gameCount=computed(()=>filterActivities(this.events()??[],'GAMES').length);
 constructor(){effect(onCleanup=>{
    const day=this.day(); const learner=this.learner(); this.refresh();
    this.events.set(null);this.error.set('');
    if(!day){this.error.set('Bitte ein Datum auswählen.');return;}
    let params=new HttpParams().set('day',day);
    if(learner)params=params.set('learnerId',learner);
    const sub=this.http.get<ActivityEvent[]>('/api/v1/demo/activity',{params}).subscribe({next:events=>this.events.set(events),error:()=>this.error.set('Tagesrückblick nicht verfügbar. Bitte erneut versuchen.')});
    onCleanup(()=>sub.unsubscribe());
 });}
 name(id:string){return this.learners().find(l=>l.id===id)?.name??'Unbekannt';}
}
