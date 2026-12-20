import {Component,input,output} from '@angular/core';
import {Overview,WorkspaceTarget,activityLabels} from './learning-overview';
@Component({selector:'app-learning-overview',templateUrl:'./learning-overview.component.html',styleUrl:'./learning-overview.component.css'})
export class LearningOverviewComponent{
 overview=input<Overview|null>(null);loading=input(false);error=input('');activity=input(false);offset=input(0);
 open=output<WorkspaceTarget>();dayChange=output<string>();pageChange=output<number>();retry=output<void>();
 labels=activityLabels;
 time(value:string){return new Intl.DateTimeFormat('de-CH',{timeZone:'Europe/Zurich',hour:'2-digit',minute:'2-digit'}).format(new Date(value));}
}
