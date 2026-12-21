export type ActivitySource='BBNATOR'|'JIRA'|'GITLAB'|'CI'|'GIT_GAME'|'SQL_GAME'|'PROMPT_GAME';
export interface ActivityEvent {id:string;learnerId:string;occurredAt:string;source:ActivitySource;kind:string;title:string;detail:string;origin:'DEMO_WORKFLOW'|'SYNTHETIC_EXAMPLE'|'VOLUNTARY_SHARE';reference:string|null;}
export interface ActivityLearner {id:string;name:string;semester:number;}
export const sourceLabels:Record<ActivitySource,string>={BBNATOR:'BB-NATOR',JIRA:'Jira',GITLAB:'GitLab',CI:'CI',GIT_GAME:'Daily Rebase',SQL_GAME:'Daily Query',PROMPT_GAME:'Daily Prompt'};
export const originLabels:Record<ActivityEvent['origin'],string>={DEMO_WORKFLOW:'Demo-Workflow · Akteur unbekannt',SYNTHETIC_EXAMPLE:'Fiktives externes Beispiel',VOLUNTARY_SHARE:'Freiwillig geteilt · nicht verifiziert'};
export type ActivityFilter='ALL'|'BBNATOR'|'EXTERNAL'|'GAMES';
export function swissDay(date:Date):string{
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Zurich',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
 const get=(type:string)=>parts.find(x=>x.type===type)?.value??'';
 return get('year')+'-'+get('month')+'-'+get('day');
}
export function filterActivities(events:readonly ActivityEvent[],filter:ActivityFilter):ActivityEvent[]{
 return events.filter(e=>filter==='ALL'||(filter==='BBNATOR'&&e.source==='BBNATOR')||
 (filter==='EXTERNAL'&&['JIRA','GITLAB','CI'].includes(e.source))||(filter==='GAMES'&&['GIT_GAME','SQL_GAME','PROMPT_GAME'].includes(e.source)));
}
export function eventTime(value:string):string{return new Intl.DateTimeFormat('de-CH',{timeZone:'Europe/Zurich',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(value));}
