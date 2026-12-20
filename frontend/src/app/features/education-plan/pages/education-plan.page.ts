import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { areas, projects, linkedCount, summarize, areaSummaries, learnerMatrix, type Plan, type PlanLearner, type MappedTask } from '../domain/education-plan';

import { demoRoadmap } from '../../demo-planning/domain/planning';

import { PerspectivesComponent } from './perspectives.component';
import { ZurichModulePlanComponent } from './zurich-module-plan.component';

@Component({
 selector:'app-education-plan', imports:[PerspectivesComponent,ZurichModulePlanComponent], changeDetection:ChangeDetectionStrategy.OnPush,
 templateUrl:'./education-plan.page.html', styleUrl:'./education-plan.page.css'
})
export class EducationPlanPage {
 private readonly http=inject(HttpClient);
 readonly learners=input.required<readonly PlanLearner[]>();
 readonly tasks=input.required<readonly MappedTask[]>();
 readonly taskLoad=input.required<'loading'|'ready'|'error'>();
 readonly initialLearner=input('');
 readonly changed=output<void>();
 readonly plan=signal<Plan|null>(null);
 readonly learner=signal('');
 readonly project=signal('');
 readonly gapsOnly=signal(false);
 readonly selectedArea=signal('');
 readonly selectedGoal=signal('');
 readonly matrixVisible=signal(false);
 readonly roadmap=demoRoadmap;
 readonly selectedLearner=computed(()=>this.learners().find(l=>l.id===this.learner()));
 readonly worlds=computed(()=>areaSummaries(this.plan()?.coverage??[]));
 readonly matrix=computed(()=>learnerMatrix(this.plan()?.coverage.map(r=>r.goal)??[],this.learners(),this.tasks(),this.project()));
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
 readonly referenceGoals=computed(()=>this.plan()?.coverage.map(r=>r.goal)??[]);
 readonly summary=computed(()=>summarize(this.plan()?.coverage??[]));
 readonly filteredTasks=computed(()=>this.tasks().filter(t=>(!this.learner()||t.learnerId===this.learner())&&(!this.project()||t.projectKey===this.project())&&(!this.selectedGoal()||t.goalCodes.includes(this.selectedGoal()))));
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
 selectLearner(id:string){this.learner.set(id);this.clearDrilldown();}
 selectProject(key:string){this.project.set(key);this.clearDrilldown();}
 clearDrilldown(){this.selectedGoal.set('');this.activeTask.set(null);this.editingProject.set('');this.saveError.set('');}
 selectArea(code:string){if(this.saving())return;this.activeTask.set(null);this.selectedArea.set(this.selectedArea()===code?'':code);this.selectedGoal.set('');}
 drillDown(learnerId:string,area:string,goal:string){if(this.saving())return;this.learner.set(learnerId);this.clearDrilldown();this.selectedArea.set(area);this.selectedGoal.set(goal);this.gapsOnly.set(false);this.matrixVisible.set(false);}
 rows(area:string){return this.plan()?.coverage.filter(r=>r.goal.area===area && (!this.selectedGoal()||r.goal.code===this.selectedGoal()) && (!this.gapsOnly()||linkedCount(r)===0))??[];}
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
