import {Component,computed,effect,inject,input,output,signal} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {switchMap} from 'rxjs';
import {mappedReferences} from './learning-coverage';
type Goal={id:string;perspective:string;title:string;referenceCode:string|null;semester:number;dueDate:string|null;state:string;revision:number};
type Task={id:string;title:string;purpose:string;criteria:string;projectKey:string;plannedMinutes:number;semester:number;dueDate:string|null;status:string;revision:number;referenceCodes:string[];goalIds:string[]};
type Feedback={id:string;taskId:string|null;authorId:string;kind:string;message:string;createdAt:string};
type Workspace={learnerId:string;mentor:boolean;versionKey:string|null;versions:{key:string;sourceUrl:string;sourceHash:string;retrievedOn:string}[];performanceGoals:{id:string;competence:string;text:string;kLevel:number;page:number}[];references:{code:string;area:string;label:string}[];goals:Goal[];tasks:Task[];feedback:Feedback[];changes:{targetId:string;action:string;revision:number;happenedAt:string}[]};
const perspectives=[['COMPANY','Betrieb'],['MENTOR','Berufsbildner'],['APPRENTICE','Meine Wünsche'],['LEARNING_PATH','Lehrpfad'],['UEK','ÜK'],['SCHOOL','Berufsfachschule']] as const;
const statuses:Record<string,string>={DRAFT:'Entwurf',ASSIGNED:'Bereit',IN_PROGRESS:'In Arbeit',BLOCKED:'Blockiert',IN_REVIEW:'Review',DONE:'Abgeschlossen'};
@Component({selector:'app-learning-workspace',templateUrl:'./learning-workspace.component.html',styleUrl:'./learning-workspace.component.css'})
export class LearningWorkspaceComponent{
 private http=inject(HttpClient);
 learner=input.required<string>(); learnerName=input.required<string>(); semester=input<number|null>(null);
 section=input<'tasks'|'plan'|'feedback'>('tasks');
 targetTask=input<string|null>(null);
 focusTask=signal<string|null>(null);
 sectionChange=output<'tasks'|'plan'|'feedback'>();
 data=signal<Workspace|null>(null);error=signal('');busy=signal(false);refresh=signal(0);
 tab=signal<'tasks'|'plan'|'feedback'>('tasks');filter=signal('ALL');selectedSemester=signal(0);
 taskEditor=signal<Task|null|undefined>(undefined);
 goalEditor=signal<Goal|null|undefined>(undefined);
 feedbackEditor=signal<{taskId:string|null;kind:string;transition?:string;revision?:number}|null>(null);
 readonly perspectives=perspectives; readonly semesters=[1,2,3,4,5,6,7,8];readonly statuses=statuses;
 title=signal('');purpose=signal('');criteria=signal('');project=signal('MAILMARMOT');minutes=signal(120);term=signal(1);due=signal('');
 refs=signal<string[]>([]);goalIds=signal<string[]>([]);
 goalTitle=signal('');goalSource=signal('COMPANY');goalReference=signal('');goalTerm=signal(1);goalDate=signal('');goalState=signal('PLANNED');
 message=signal('');version=signal('');
 feedbackScope=signal('ALL');feedbackOffset=signal(0);feedbackPageSize=50;feedbackRows=signal<Feedback[]>([]);feedbackLoading=signal(false);feedbackError=signal('');
 tasks=computed(()=>this.data()?.tasks.filter(t=>(!this.focusTask()||t.id===this.focusTask())&&(this.filter()==='ALL'||t.status===this.filter())&&(!this.selectedSemester()||t.semester===this.selectedSemester()))??[]);
 mapped=computed(()=>mappedReferences(this.data()?.tasks??[],this.data()?.goals??[]));
 active=computed(()=>this.data()?.tasks.filter(t=>['ASSIGNED','IN_PROGRESS','BLOCKED'].includes(t.status)).length??0);
 reviews=computed(()=>this.data()?.tasks.filter(t=>t.status==='IN_REVIEW').length??0);
 plannedMinutes=computed(()=>this.data()?.tasks.filter(t=>!['DRAFT','DONE'].includes(t.status)).reduce((s,t)=>s+t.plannedMinutes,0)??0);
 constructor(){
  effect(()=>{const target=this.targetTask();this.focusTask.set(target);if(target){this.filter.set('ALL');this.selectedSemester.set(0);}});
  effect(()=>{const section=this.section();this.tab.set(section);this.taskEditor.set(undefined);this.goalEditor.set(undefined);this.feedbackEditor.set(null);});
  effect(cleanup=>{
   const id=this.learner();this.refresh();
   this.data.set(null);this.error.set('');this.version.set('');this.feedbackScope.set('ALL');this.feedbackOffset.set(0);this.taskEditor.set(undefined);this.goalEditor.set(undefined);this.feedbackEditor.set(null);
   const sub=this.http.get<Workspace>('/api/v1/learning/'+encodeURIComponent(id)).subscribe({next:d=>this.data.set(d),error:()=>this.error.set('Arbeitsbereich nicht verfügbar oder keine Berechtigung.')});
   cleanup(()=>sub.unsubscribe());
  });
  effect(cleanup=>{
   const id=this.learner(),d=this.data(),tab=this.tab(),scope=this.feedbackScope(),offset=this.feedbackOffset();
   this.feedbackRows.set([]);this.feedbackError.set('');this.feedbackLoading.set(false);
   if(tab!=='feedback'||!d||d.learnerId!==id)return;
   this.feedbackLoading.set(true);
   const params:Record<string,string|number|boolean>={limit:this.feedbackPageSize,offset};
   if(scope==='PLATFORM')params['platform']=true;else if(scope!=='ALL')params['taskId']=scope;
   const sub=this.http.get<Feedback[]>('/api/v1/learning/'+encodeURIComponent(id)+'/feedback',{params}).subscribe({next:rows=>{this.feedbackRows.set(rows);this.feedbackLoading.set(false);},error:()=>{this.feedbackError.set('Feedback konnte nicht geladen werden.');this.feedbackLoading.set(false);}});
   cleanup(()=>sub.unsubscribe());
  });
 }
 switchTab(tab:'tasks'|'plan'|'feedback'){this.tab.set(tab);this.sectionChange.emit(tab);this.taskEditor.set(undefined);this.goalEditor.set(undefined);this.feedbackEditor.set(null);}
 refreshData(){this.refresh.update(v=>v+1);}
 mutate(method:string,path:string,body:unknown){
  if(this.busy()||!this.data())return;
  const id=this.learner();this.busy.set(true);this.error.set('');
  this.http.get<{token:string}>('/api/v1/session/csrf').pipe(switchMap(csrf=>this.http.request(method,'/api/v1/learning/'+encodeURIComponent(id)+path,{body,headers:{'X-XSRF-TOKEN':csrf.token}}))).subscribe({
   next:()=>{this.busy.set(false);this.refreshData();},
   error:e=>{this.busy.set(false);this.error.set(e.status===409?'Konflikt – bitte neu laden.':e.status===400?'Eingaben oder Zielverknüpfungen prüfen.':e.status===403?'Keine Berechtigung für diese Aktion.':'Speichern fehlgeschlagen.');}
  });
 }
 newTask(t:Task|null=null){this.taskEditor.set(t);this.title.set(t?.title??'');this.purpose.set(t?.purpose??'');this.criteria.set(t?.criteria??'');this.project.set(t?.projectKey??'MAILMARMOT');this.minutes.set(t?.plannedMinutes??120);this.term.set(t?.semester??this.semester()??1);this.due.set(t?.dueDate??'');this.refs.set(t?.referenceCodes??[]);this.goalIds.set(t?.goalIds??[]);}
 toggleRef(code:string){this.refs.update(x=>x.includes(code)?x.filter(v=>v!==code):[...x,code]);}
 toggleGoal(id:string){this.goalIds.update(x=>x.includes(id)?x.filter(v=>v!==id):[...x,id]);}
 saveTask(event:Event,assign:boolean){event.preventDefault();const t=this.taskEditor();const draft={title:this.title(),purpose:this.purpose(),criteria:this.criteria(),projectKey:this.project(),plannedMinutes:this.minutes(),semester:this.term(),dueDate:this.due()||null,referenceCodes:this.refs(),goalIds:this.goalIds(),assign};this.mutate(t?'PUT':'POST',t?'/tasks/'+t.id:'/tasks',t?{draft,revision:t.revision}:draft);}
 newGoal(g:Goal|null=null){this.goalEditor.set(g);this.goalTitle.set(g?.title??'');this.goalSource.set(g?.perspective??(this.data()?.mentor?'COMPANY':'APPRENTICE'));this.goalReference.set(g?.referenceCode??'');this.goalTerm.set(g?.semester??this.semester()??1);this.goalDate.set(g?.dueDate??'');this.goalState.set(g?.state??'PLANNED');}
 saveGoal(event:Event){event.preventDefault();const g=this.goalEditor();const body={title:this.goalTitle(),referenceCode:this.goalReference()||null,semester:this.goalTerm(),dueDate:this.goalDate()||null};this.mutate(g?'PATCH':'POST',g?'/goals/'+g.id:'/goals',g?{...body,state:this.goalState(),revision:g.revision}:{...body,perspective:this.goalSource()});}
 canEdit(g:Goal){return !!this.data()?.mentor||g.perspective==='APPRENTICE'&&g.state==='PROPOSED';}
 goalsFor(p:string){return this.data()?.goals.filter(g=>g.perspective===p&&(!this.selectedSemester()||g.semester===this.selectedSemester()))??[];}
 taskFeedback(t:Task){return this.data()?.feedback.filter(f=>f.taskId===t.id)??[];}
 filterFeedback(scope:string){this.feedbackOffset.set(0);this.feedbackScope.set(scope);}
 showHistory(taskId:string){this.switchTab('feedback');this.filterFeedback(taskId);}
 pageFeedback(delta:number){this.feedbackOffset.update(v=>Math.max(0,v+delta*this.feedbackPageSize));}
 changeTitle(id:string){return this.data()?.tasks.find(t=>t.id===id)?.title??this.data()?.goals.find(g=>g.id===id)?.title??'Eintrag';}
 label(status:string){return statuses[status]??status;}
 feedbackFor(taskId:string|null,kind:string,transition?:string,revision?:number){this.feedbackEditor.set({taskId,kind,transition,revision});this.message.set('');}
 sendFeedback(event:Event){event.preventDefault();const f=this.feedbackEditor();if(!f)return;this.mutate(f.transition?'PATCH':'POST',f.transition?'/tasks/'+f.taskId:'/feedback',f.transition?{status:f.transition,revision:f.revision,feedback:this.message()}:{taskId:f.taskId,kind:f.kind,message:this.message()});}
 change(t:Task,status:string){if(status==='BLOCKED'||this.data()?.mentor&&t.status==='IN_REVIEW'){this.feedbackFor(t.id,status==='BLOCKED'?'BLOCKER':'REVIEW',status,t.revision);return;}this.mutate('PATCH','/tasks/'+t.id,{status,revision:t.revision});}
 pin(){if(this.version())this.mutate('POST','/version',{versionKey:this.version()});}
}
