/** BBW plan references: factual module IDs and short original navigation labels.
 * BBW groups the modules by pairs of semesters, and explicitly allows shifts within a school year.
 * No enrolment, exact semester, booking, completion or competence is inferred.
 */
export const bbwSchoolSource={
 publisher:'BBW Berufsbildungsschule Winterthur',
 url:'https://bbw.ch/wp-content/uploads/2024/11/Modulplaene-Applikationsentwickler-2026-V1.pdf',
 checkedOn:'2026-12-19',
 versionDate:'28.04.2026'
} as const;
export const bbwCohorts=[
 {id:'bbw-app2023-v4',start:2023,end:2027,version:4,page:1},
 {id:'bbw-app2024-v3',start:2024,end:2028,version:3,page:2},
 {id:'bbw-app2025-v2',start:2025,end:2029,version:2,page:3},
 {id:'bbw-app2026-v1',start:2026,end:2030,version:1,page:4}
] as const;
export type BbwCohort=typeof bbwCohorts[number];
export type TrainingYear=1|2|3|4;
export type Semester=1|2|3|4|5|6|7|8;
export interface SchoolModule{code:string;label:string;year:TrainingYear;}
export interface CourseModule{code:string;label:string;year:TrainingYear;}
const labels:Readonly<Record<string,string>>={
 '162':'Datenmodellierung','431':'Selbständige Aufträge','231':'Datenschutz','319':'App-Entwicklung',
 '164':'Datenbankaufbau','293':'Web-Publishing','117':'IT- und Netzaufbau','122':'Scripting',
 '346':'Cloud-Konzeption','426':'Agile Entwicklung','320':'Objektorientierung','322':'UI-Entwicklung',
 '347':'Container','254':'Geschäftsprozesse','165':'NoSQL','114':'Codierung und Kryptografie',
 '450':'Softwaretests','306':'Kleinprojekt im Betrieb','183':'App-Sicherheit','323':'Funktionale Programmierung',
 '321':'Verteilte Software','324':'DevOps-Werkzeuge','241':'Innovationsprojekt starten','245':'Innovationsprojekt umsetzen'
};
// Each array lists the modules within a single year; array ordering is NOT a timetable.
// The verified 2023/24 and 2025/26 sheets show the same year-level membership;
// the rows within year 1 and 2 differ. Retain each sheet's grouping order for display.
const early:readonly (readonly string[])[]=[
 ['162','117','231','319','164','114','431','293'],
 ['165','346','320','322','254','347','122','426'],
 ['306','241','183','323'],
 ['450','245','321','324']
];
const later:readonly (readonly string[])[]=[
 ['117','162','231','293','114','164','431','319'],
 ['122','346','320','322','165','347','254','426'],
 ['306','241','183','323'],
 ['450','245','321','324']
];
export const trainingYears:readonly TrainingYear[]=[1,2,3,4];
export function learningYear(semester:number|null):TrainingYear|null{
 return semester!==null&&Number.isInteger(semester)&&semester>=1&&semester<=8?Math.ceil(semester/2) as TrainingYear:null;
}
export function schoolModules(cohort:BbwCohort,year:TrainingYear):readonly SchoolModule[]{
 return (cohort.start<2025?early:later)[year-1].map(code=>({code,label:labels[code],year}));
}
export const bbwCourseModules:readonly CourseModule[]=[
 {code:'187',label:'Arbeitsplatz und OS',year:1},
 {code:'106',label:'Datenbankpraxis',year:1},
 {code:'294',label:'Web-Frontend',year:2},
 {code:'210',label:'Public Cloud',year:2},
 {code:'295',label:'App-Backend',year:2},
 {code:'223',label:'Mehrbenutzer-Anwendungen',year:3},
 {code:'335',label:'Mobile Apps',year:3}
];
export function coursesForYear(year:TrainingYear){return bbwCourseModules.filter(m=>m.year===year);}

export interface ModuleOverride{moduleCode:string;semester:number;}
export interface BbwPersonalPlan{cohortId:string|null;revision:number;overrides:readonly ModuleOverride[];}
export function overrideSemester(rows:readonly ModuleOverride[],code:string):number|null{
 return rows.find(r=>r.moduleCode===code)?.semester??null;
}
export function withOverride(rows:readonly ModuleOverride[],code:string,semester:number|null):readonly ModuleOverride[]{
 const remaining=rows.filter(r=>r.moduleCode!==code);
 return semester===null?remaining:[...remaining,{moduleCode:code,semester}];
}
