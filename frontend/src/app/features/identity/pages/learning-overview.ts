export interface LearnerSummary {learnerId:string;name:string;semester:number|null;self:boolean;open:number;review:number;blocked:number;mapped:number;plannedMinutes:number}
export interface TaskPreview {learnerId:string;learnerName:string;self:boolean;taskId:string;title:string;projectKey:string;status:string;plannedMinutes:number;dueDate:string|null}
export interface Activity {learnerId:string;learnerName:string;self:boolean;taskId:string|null;title:string;action:string;actorName:string;occurredAt:string}
export interface Overview {day:string;learners:LearnerSummary[];nextTasks:TaskPreview[];reviews:TaskPreview[];activity:Activity[];activityHasMore:boolean}
export interface WorkspaceTarget {learnerId:string;self:boolean;taskId?:string|null}
export const activityLabels:Record<string,string>={TASK_DRAFT:'Entwurf bearbeitet',TASK_ASSIGNED:'Aufgabe zugewiesen',TASK_IN_PROGRESS:'In Arbeit',TASK_BLOCKED:'Blocker gemeldet',TASK_IN_REVIEW:'Review eingereicht',TASK_DONE:'Review abgeschlossen',GOAL_CREATED:'Ziel erstellt',GOAL_UPDATED:'Ziel bearbeitet',FEEDBACK_QUESTION:'Rückfrage',FEEDBACK_BLOCKER:'Blocker-Feedback',FEEDBACK_REVIEW:'Review-Feedback',FEEDBACK_PLATFORM:'Plattform-Feedback'};
export const taskLabels:Record<string,string>={ASSIGNED:'Bereit',IN_PROGRESS:'In Arbeit',BLOCKED:'Blockiert',IN_REVIEW:'Review'};
