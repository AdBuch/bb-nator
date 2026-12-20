import {LearningWorkspaceComponent} from './learning-workspace.component';
import {Component,computed,effect,inject,input,output,signal} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {forkJoin,switchMap} from 'rxjs';
import {bbwCohorts,schoolModules,coursesForYear,learningYear} from '../../education-plan/domain/zurich-module-plan';
type Mode='admin'|'lead'|'mentor'|'learner'|'audit';
interface Account{id:string;subject:string;displayName:string;active:boolean;roles:string[];}
interface Directory{id:string;displayName:string;roles:string[];}
interface Assignment{mentorId:string;apprenticeId:string;}
interface Profile{id:string;displayName:string;cohortId:string|null;semester:number|null;revision:number;editable:boolean;}
interface Audit{actorId:string;targetId:string;mentorId:string|null;action:string;occurredAt:string;}
@Component({selector:'app-pilot-workspace',templateUrl:'./pilot-workspace.component.html',imports:[LearningWorkspaceComponent],styleUrl:'./pilot-workspace.component.css'})
export class PilotWorkspaceComponent{
 private readonly http=inject(HttpClient);
 readonly mode=input.required<Mode>();
 readonly section=input<'tasks'|'plan'|'feedback'>('tasks');
 readonly sectionChange=output<'tasks'|'plan'|'feedback'>();
 readonly targetLearner=input<string|null>(null);
 readonly targetTask=input<string|null>(null);
 readonly selectedTask=computed(()=>this.activeProfile()?.id===this.targetLearner()?this.targetTask():null);
 readonly base='/api/v1/pilot';
 readonly accounts=signal<Account[]>([]);
 readonly directory=signal<Directory[]>([]);
 readonly assignments=signal<Assignment[]>([]);
 readonly profiles=signal<Profile[]>([]);
 readonly activeLearner=signal<string|null>(null);
 readonly activeProfile=computed(()=>this.profiles().find(p=>p.id===this.activeLearner())??this.profiles()[0]??null);
 readonly events=signal<Audit[]>([]);
 readonly auditAction=signal('');
 readonly auditOffset=signal(0);
 readonly auditPageSize=100;
 readonly auditActions=['ACCOUNT_CREATED','ACCOUNT_DEACTIVATED','ASSIGNMENT_CREATED','ASSIGNMENT_REVOKED','PROFILE_READ','PROFILE_UPDATED'];
 readonly refresh=signal(0);
 readonly state=signal<'loading'|'ready'|'error'>('loading');
 readonly busy=signal(false);
 readonly notice=signal('');
 readonly subject=signal('');
 readonly displayName=signal('');
 readonly newRole=signal('APPRENTICE');
 readonly mentor=signal('');
 readonly apprentice=signal('');
 readonly selected=signal<Profile|null>(null);
 readonly cohort=signal('');
 readonly semester=signal(1);
 readonly cohorts=bbwCohorts;
 readonly semesters=[1,2,3,4,5,6,7,8];
 readonly roles=['APPRENTICE','MENTOR','BB_LEAD','AUDITOR'];
 readonly mentors=computed(()=>this.directory().filter(r=>r.roles.includes('MENTOR')||r.roles.includes('BB_LEAD')));
 readonly apprentices=computed(()=>this.directory().filter(r=>r.roles.includes('APPRENTICE')));
 constructor(){
  effect(()=>{this.activeLearner.set(this.targetLearner());});
  effect(cleanup=>{
   const mode=this.mode();this.refresh();
   this.state.set('loading');this.accounts.set([]);this.directory.set([]);this.assignments.set([]);this.profiles.set([]);this.events.set([]);this.selected.set(null);
   const ok=()=>this.state.set('ready'),fail=()=>{this.state.set('error');};
   const sub=mode==='admin'?this.http.get<Account[]>(this.base+'/accounts').subscribe({next:r=>{this.accounts.set(r);ok();},error:fail})
    :mode==='lead'?forkJoin({directory:this.http.get<Directory[]>(this.base+'/directory'),assignments:this.http.get<Assignment[]>(this.base+'/assignments')}).subscribe({next:r=>{this.directory.set(r.directory);this.assignments.set(r.assignments);ok();},error:fail})
    :mode==='audit'?this.http.get<Audit[]>(this.base+'/audit',{params:{action:this.auditAction(),limit:this.auditPageSize,offset:this.auditOffset()}}).subscribe({next:r=>{this.events.set(r);ok();},error:fail})
    :this.http.get<Profile[]>(this.base+'/profiles').subscribe({next:r=>{this.profiles.set(r.filter(p=>mode==='mentor'?p.editable:!p.editable));ok();},error:fail});
   cleanup(()=>sub.unsubscribe());
  });
 }
 filterAudit(action:string){this.auditOffset.set(0);this.auditAction.set(action);}
 auditPage(delta:number){this.auditOffset.update(offset=>Math.max(0,offset+delta*this.auditPageSize));}
 reload(){this.refresh.update(x=>x+1);}
 name(id:string){return this.directory().find(d=>d.id===id)?.displayName??id;}
 cohortLabel(id:string|null){const c=this.cohorts.find(c=>c.id===id);return c?c.start+'–'+c.end+' · v'+c.version:'Noch nicht zugewiesen';}
 modules(p:Profile){const c=this.cohorts.find(c=>c.id===p.cohortId),y=learningYear(p.semester);return c&&y?schoolModules(c,y):[];}
 courses(p:Profile){const y=learningYear(p.semester);return y&&p.cohortId?coursesForYear(y):[];}
 mutate(method:'POST'|'PATCH',path:string,body:unknown){
  if(this.busy()||this.state()!=='ready')return;
  this.busy.set(true);this.notice.set('');
  this.http.get<{token:string}>('/api/v1/session/csrf').pipe(switchMap(csrf=>this.http.request(method,this.base+path,{body,headers:{'X-XSRF-TOKEN':csrf.token}}))).subscribe({
   next:()=>{this.busy.set(false);this.notice.set('Gespeichert.');this.refresh.update(x=>x+1);},
   error:e=>{this.busy.set(false);this.notice.set(e.status===409?'Konflikt: bitte neu laden.':e.status===403?'Keine Berechtigung. Bitte Rollen und Zuweisung prüfen.':'Vorgang fehlgeschlagen.');}
  });
 }
 create(event:Event){event.preventDefault();if(this.subject().trim()&&this.displayName().trim())this.mutate('POST','/accounts',{subject:this.subject(),displayName:this.displayName(),role:this.newRole()});}
 deactivate(a:Account){if(a.active&&!a.roles.includes('ADMIN')&&window.confirm(a.displayName+' deaktivieren?'))this.mutate('POST','/accounts/'+encodeURIComponent(a.id)+'/deactivate',null);}
 assign(event:Event){event.preventDefault();if(this.mentor()&&this.apprentice()&&this.mentor()!==this.apprentice())this.mutate('POST','/assignments',{mentorId:this.mentor(),apprenticeId:this.apprentice()});}
 revoke(a:Assignment){if(window.confirm('Mentor-Zuweisung aufheben?'))this.mutate('POST','/assignments/revoke',a);}
 edit(p:Profile){if(!p.editable||this.busy())return;this.selected.set(p);this.cohort.set(p.cohortId??'');this.semester.set(p.semester??1);}
 save(event:Event){event.preventDefault();const p=this.selected();if(p?.editable&&this.cohort())this.mutate('PATCH','/profiles/'+encodeURIComponent(p.id),{cohortId:this.cohort(),semester:this.semester(),revision:p.revision});}
}
