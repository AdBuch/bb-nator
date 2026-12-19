import {ChangeDetectionStrategy,Component,computed,input,signal} from '@angular/core';
import {coursesForYear,learningYear,modulesForSemester,trainingYears,unallocatedModules,zurichCourseSource,zurichSchoolSource,type Semester,type TrainingYear} from '../domain/zurich-module-plan';
@Component({selector:'app-zurich-module-plan',changeDetection:ChangeDetectionStrategy.OnPush,templateUrl:'./zurich-module-plan.component.html',styleUrl:'./zurich-module-plan.component.css'})
export class ZurichModulePlanComponent {
 readonly semester=input<number|null>(null);
 readonly selectedYear=signal<TrainingYear|'all'|null>(null);
 readonly schoolSource=zurichSchoolSource;
 readonly courseSource=zurichCourseSource;
 readonly years=trainingYears;
 readonly currentYear=computed(()=>learningYear(this.semester()));
 readonly effectiveYear=computed(()=>this.selectedYear()??this.currentYear()??'all');
 readonly visibleYears=computed(()=>this.years.filter(y=>this.effectiveYear()==='all'||this.effectiveYear()===y));
 readonly school=modulesForSemester;
 readonly courses=coursesForYear;
 readonly withoutSemester=unallocatedModules;
 semesters(year:TrainingYear):readonly Semester[]{return [year*2-1,year*2] as Semester[];}
}
