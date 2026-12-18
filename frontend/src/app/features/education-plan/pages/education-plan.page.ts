import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { areas, projects, linkedCount, summarize, type Plan, type PlanLearner, type MappedTask } from '../domain/education-plan';

@Component({
 selector:'app-education-plan', changeDetection:ChangeDetectionStrategy.OnPush,
 templateUrl:'./education-plan.page.html', styleUrl:'./education-plan.page.css'
})
export class EducationPlanPage {
 private readonly http=inject(HttpClient);
 readonly learners=input.required<readonly PlanLearner[]>();
 readonly tasks=input.required<readonly MappedTask[]>();
 readonly initialLearner=input('');
 readonly changed=output<void>();
 readonly plan=signal<Plan|null>(null);
 readonly learner=signal('');
 readonly project=signal('');
 readonly gapsOnly=signal(false);
 readonly activeTask=signal<MappedTask|null>(null);
 readonly editingProject=signal('');
 readonly draftProjectCodes=signal<string[]>([]);
 readonly draftProject=signal('');
 readonly draftCodes=signal<string[]>([]);
 readonly error=signal('');
 readonly saveError=signal('');
 readonly saving=signal(false);
 readonly refresh=signal(0);
 readonly areas=areas;
 readonly projects=projects;
 readonly linkedCount=linkedCount;
 readonly summary=computed(()=>summarize(this.plan()?.coverage??[]));
 readonly filteredTasks=computed(()=>this.tasks().filter(t=>(!this.learner()||t.learnerId===this.learner())&&(!this.project()||t.projectKey===this.project())));
 constructor(){
   effect(()=>{this.learner.set(this.initialLearner());});
   effect(onCleanup=>{
     this.refresh(); this.tasks(); // refresh after upstream task changes
     let params=new HttpParams();
     if(this.learner())params=params.set('learnerId',this.learner());
     if(this.project())params=params.set('projectKey',this.project());
     this.plan.set(null);this.error.set('');
     const sub=this.http.get<Plan>('/api/v1/demo/plan',{params}).subscribe({
       next:p=>this.plan.set(p),error:()=>this.error.set('Bildungsplan nicht verfügbar. Bitte erneut versuchen.')
     });
     onCleanup(()=>sub.unsubscribe());
   });
 }
 rows(area:string){return this.plan()?.coverage.filter(r=>r.goal.area===area && (!this.gapsOnly()||linkedCount(r)===0))??[];}
 learnerName(id:string){return this.learners().find(l=>l.id===id)?.name??'Unbekannt';}
 projectName(key:string|null){return projects.find(p=>p.key===key)?.name??'Kein Projekt';}
 beginProject(){const project=this.project();const data=this.plan();if(!project||!data)return;this.activeTask.set(null);this.editingProject.set(project);this.draftProjectCodes.set([...data.projectGoalCodes]);this.saveError.set('');}
 toggleProject(code:string,checked:boolean){this.draftProjectCodes.update(c=>checked?[...new Set([...c,code])]:c.filter(x=>x!==code));}
 saveProject(){const key=this.editingProject();if(!key||this.saving())return;this.saving.set(true);this.saveError.set('');this.http.patch('/api/v1/demo/projects/'+encodeURIComponent(key)+'/goals',{goalCodes:this.draftProjectCodes()}).subscribe({next:()=>{this.saving.set(false);this.editingProject.set('');this.refresh.update(x=>x+1);},error:()=>{this.saving.set(false);this.saveError.set('Projektziele konnten nicht gespeichert werden.');}});}
 begin(task:MappedTask){this.editingProject.set('');this.activeTask.set(task);this.draftProject.set(task.projectKey??'');this.draftCodes.set([...task.goalCodes]);this.saveError.set('');}
 toggle(code:string,checked:boolean){this.draftCodes.update(c=>checked?[...new Set([...c,code])]:c.filter(x=>x!==code));}
 save(){
   const task=this.activeTask();if(!task||this.saving())return;
   this.saving.set(true);this.saveError.set('');
   this.http.patch('/api/v1/demo/tasks/'+encodeURIComponent(task.id)+'/mapping',{projectKey:this.draftProject()||null,goalCodes:this.draftCodes()}).subscribe({
     next:()=>{this.saving.set(false);this.activeTask.set(null);this.refresh.update(x=>x+1);this.changed.emit();},
     error:()=>{this.saving.set(false);this.saveError.set('Zuordnung konnte nicht gespeichert werden.');}
   });
 }
}
