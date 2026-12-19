import {ChangeDetectionStrategy,Component,computed,input,signal} from '@angular/core';
import {bbwCohorts,bbwSchoolSource,coursesForYear,learningYear,schoolModules,trainingYears,type BbwCohort,type TrainingYear} from '../domain/zurich-module-plan';
@Component({selector:'app-zurich-module-plan',changeDetection:ChangeDetectionStrategy.OnPush,templateUrl:'./zurich-module-plan.component.html',styleUrl:'./zurich-module-plan.component.css'})
export class ZurichModulePlanComponent{
 readonly semester=input<number|null>(null);
 readonly selectedYear=signal<TrainingYear|'all'|null>(null);
 readonly cohorts=bbwCohorts;
 readonly selectedCohort=signal<BbwCohort>(bbwCohorts[3]);
 readonly schoolSource=bbwSchoolSource;
 readonly sourceUrl=computed(()=>this.schoolSource.url+'#page='+this.selectedCohort().page);
 readonly years=trainingYears;
 readonly currentYear=computed(()=>learningYear(this.semester()));
 readonly effectiveYear=computed(()=>this.selectedYear()??this.currentYear()??'all');
 readonly visibleYears=computed(()=>this.years.filter(y=>this.effectiveYear()==='all'||this.effectiveYear()===y));
 readonly courses=coursesForYear;
 school(year:TrainingYear){return schoolModules(this.selectedCohort(),year);}
 selectCohort(id:string){const cohort=this.cohorts.find(c=>c.id===id);if(cohort)this.selectedCohort.set(cohort);}
}
