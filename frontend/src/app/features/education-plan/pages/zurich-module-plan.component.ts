import {ChangeDetectionStrategy,Component,computed,effect,inject,input,signal} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {bbwCohorts,bbwSchoolSource,coursesForYear,learningYear,schoolModules,trainingYears,overrideSemester,withOverride,type BbwCohort,type BbwPersonalPlan,type ModuleOverride,type TrainingYear} from '../domain/zurich-module-plan';
@Component({selector:'app-zurich-module-plan',changeDetection:ChangeDetectionStrategy.OnPush,templateUrl:'./zurich-module-plan.component.html',styleUrl:'./zurich-module-plan.component.css'})
export class ZurichModulePlanComponent{
 private readonly http=inject(HttpClient);
 readonly semester=input<number|null>(null);
 readonly learnerId=input('');
 readonly editable=input(false);
 readonly selectedYear=signal<TrainingYear|'all'|null>(null);
 readonly cohorts=bbwCohorts;
 readonly selectedCohort=signal<BbwCohort>(bbwCohorts[3]);
 readonly personalPlan=signal<BbwPersonalPlan|null>(null);
 readonly overrides=signal<readonly ModuleOverride[]>([]);
 readonly status=signal<'loading'|'ready'|'error'>('loading');
 readonly saving=signal(false);
 readonly notice=signal('');
 readonly refresh=signal(0);
 readonly schoolSource=bbwSchoolSource;
 readonly sourceUrl=computed(()=>this.schoolSource.url+'#page='+this.selectedCohort().page);
 readonly years=trainingYears;
 readonly semesterOptions=[1,2,3,4,5,6,7,8];
 readonly currentYear=computed(()=>learningYear(this.semester()));
 readonly effectiveYear=computed(()=>this.selectedYear()??this.currentYear()??'all');
 readonly visibleYears=computed(()=>this.years.filter(y=>this.effectiveYear()==='all'||this.effectiveYear()===y));
 readonly courses=coursesForYear;
 readonly plannedRows=computed(()=>this.editable()||this.matching()?[...this.overrides()].sort((a,b)=>a.semester-b.semester||a.moduleCode.localeCompare(b.moduleCode)):[]);
 readonly assigned=computed(()=>this.cohorts.find(c=>c.id===this.personalPlan()?.cohortId)??null);
 readonly matching=computed(()=>this.personalPlan()?.cohortId===this.selectedCohort().id);
 constructor(){
   effect(onCleanup=>{
     const id=this.learnerId();this.refresh();
     this.personalPlan.set(null);this.overrides.set([]);this.notice.set('');this.selectedCohort.set(bbwCohorts[3]);this.selectedYear.set(null);
     if(!id){this.status.set('ready');return;}
     this.status.set('loading');
     const subscription=this.http.get<BbwPersonalPlan>(this.url(id)).subscribe({next:plan=>{this.apply(plan);this.status.set('ready');},error:()=>this.status.set('error')});
     onCleanup(()=>subscription.unsubscribe());
   });
 }
 url(id:string){return '/api/v1/demo/learners/'+encodeURIComponent(id)+'/bbw-plan';}
 private apply(plan:BbwPersonalPlan){
   this.personalPlan.set(plan);this.overrides.set(plan.overrides);
   const cohort=this.cohorts.find(c=>c.id===plan.cohortId);
   if(cohort)this.selectedCohort.set(cohort);
 }
 school(year:TrainingYear){return schoolModules(this.selectedCohort(),year);}
 selectCohort(id:string){
   const cohort=this.cohorts.find(c=>c.id===id);
   if(cohort&&!this.saving())this.selectedCohort.set(cohort);
 }
 planned(code:string){return this.editable()||this.matching()?overrideSemester(this.overrides(),code):null;}
 changeSemester(code:string,value:string){
   if(!this.editable()||this.saving()||!this.personalPlan())return;
   const semester=value===''?null:Number(value);
   if(semester!==null&&!this.semesterOptions.includes(semester))return;
   this.overrides.update(rows=>withOverride(rows,code,semester));
 }
 save(){
   const id=this.learnerId(),plan=this.personalPlan();
   if(!this.editable()||!id||!plan||this.saving()||this.status()!=='ready')return;
   this.saving.set(true);this.notice.set('');
   this.http.patch<BbwPersonalPlan>(this.url(id),{cohortId:this.selectedCohort().id,revision:plan.revision,overrides:this.overrides()}).subscribe({
    next:result=>{this.saving.set(false);if(this.learnerId()===id){this.apply(result);this.notice.set('Individueller BBW-Plan gespeichert.');}},
    error:error=>{this.saving.set(false);if(this.learnerId()===id)this.notice.set(error.status===409?'Plan wurde inzwischen geändert. Bitte neu laden.':'Plan konnte nicht gespeichert werden.');}
   });
 }
 reload(){if(!this.saving())this.refresh.update(x=>x+1);}
}
