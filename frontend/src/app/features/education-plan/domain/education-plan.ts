export interface Goal { code:string; area:string; label:string; }
export interface Coverage { goal:Goal; assigned:number; inProgress:number; inReview:number; done:number; verifiedTaskEvidence:number; }
export interface Plan { version:string; source:string; sourceIndex:string; scope:string; projectGoalCodes:string[]; coverage:Coverage[]; }
export interface PlanLearner { id:string; name:string; semester:number; }
export interface MappedTask { id:string; learnerId:string; title:string; status:string; evidence:string; projectKey:string|null; goalCodes:string[]; }
export const areas=[{code:'A',name:'Projektarbeit'},{code:'B',name:'Support & Beratung'},{code:'C',name:'Digitale Daten'},{code:'G',name:'Applikationsentwicklung'},{code:'H',name:'Deployment & Betrieb'}] as const;
export const projects=[{key:'MAILMARMOT',name:'MailMarmot'},{key:'AI_LAB',name:'AI Engineering Lab'},{key:'OTHER',name:'Weitere Projekte'}] as const;
export function linkedCount(row:Coverage):number { return row.assigned+row.inProgress+row.inReview+row.done; }
export function summarize(rows:readonly Coverage[]) {
   return { total:rows.length, mapped:rows.filter(r=>linkedCount(r)>0).length,
      completed:rows.filter(r=>r.done>0).length, verifiedEvidence:rows.filter(r=>r.verifiedTaskEvidence>0).length };
}
