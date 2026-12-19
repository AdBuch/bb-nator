/** Public reference IDs and short original navigation labels, not assignments or verified competence. */
export const zurichSchoolSource = {
 id:'tbz-app2021-from-2023-2023-03-27', publisher:'Technische Berufsschule Zürich (TBZ)', version:'27.03.2023',
 scope:'Klassen mit Beginn ab August 2023', url:'https://tbz.ch/wp-content/uploads/modulverteilung-tbz-ap-ab2023-bivo21.pdf', checkedOn:'2026-12-19'
} as const;
export const zurichCourseSource = {
 id:'zli-app2021-standard-2024-25', publisher:'Zürcher Lehrbetriebsverband ICT (ZLI)', version:'Kursjahr 2024/25',
 scope:'Historische Übersicht des Standardwegs',url:'https://www.zli.ch/fileadmin/ZLI/010_Ausbildungszentrum/010_Ueberbetriebliche_Kurse/Dokumente/ZLI-Uek-Preise-24-25.pdf',checkedOn:'2026-12-19'
} as const;
export type TrainingYear=1|2|3|4;
export type Semester=1|2|3|4|5|6|7|8;
export interface SchoolModule {code:string;label:string;year:TrainingYear;semester:Semester|null;}
export interface CourseModule {code:string;label:string;year:TrainingYear;days:number;}
function school(semester:Semester,entries:readonly (readonly [string,string])[]):SchoolModule[]{
 return entries.map(([code,label])=>({code,label,semester,year:Math.ceil(semester/2) as TrainingYear}));
}
export const zurichSchoolModules:readonly SchoolModule[]=[
 ...school(1,[['162','Datenmodellierung'],['431','Selbständige Aufträge'],['231','Datenschutz'],['319','App-Entwicklung']]),
 ...school(2,[['164','Datenbankaufbau'],['293','Web-Publishing'],['117','IT- und Netzaufbau'],['122','Scripting']]),
 ...school(3,[['346','Cloud-Konzeption'],['426','Agile Entwicklung'],['320','Objektorientierung'],['322','UI-Entwicklung']]),
 ...school(4,[['347','Container'],['254','Geschäftsprozesse'],['165','NoSQL'],['114','Codierung und Kryptografie']]),
 {code:'183',label:'App-Sicherheit',year:3,semester:null},
 {code:'323',label:'Funktionale Programmierung',year:3,semester:null},
 {code:'450',label:'Softwaretests',year:3,semester:null},
 {code:'306',label:'Kleinprojekt im Betrieb',year:3,semester:null},
 ...school(7,[['321','Verteilte Software'],['324','DevOps-Werkzeuge']]),
 ...school(8,[['241','Innovationsprojekt starten'],['245','Innovationsprojekt umsetzen']])
];
// Historical standard-path candidates, not dates or confirmed bookings. No mandatory/elective inference from unseen PDF colours.
export const zurichCourseModules:readonly CourseModule[]=[
 {code:'187',label:'Arbeitsplatz und OS',year:1,days:5},
 {code:'106',label:'Datenbankpraxis',year:1,days:5},
 {code:'294',label:'Web-Frontend',year:2,days:5},
 {code:'295',label:'App-Backend',year:2,days:5},
 {code:'210',label:'Public Cloud',year:2,days:5},
 {code:'335',label:'Mobile Apps',year:3,days:5},
 {code:'223',label:'Mehrbenutzer-Anwendungen',year:3,days:5}
];
export const trainingYears:readonly TrainingYear[]=[1,2,3,4];
export function learningYear(semester:number|null):TrainingYear|null{
 return semester!==null&&Number.isInteger(semester)&&semester>=1&&semester<=8?Math.ceil(semester/2) as TrainingYear:null;
}
export function modulesForYear(year:TrainingYear){return zurichSchoolModules.filter(m=>m.year===year);}
export function modulesForSemester(semester:Semester){return zurichSchoolModules.filter(m=>m.semester===semester);}
export function unallocatedModules(year:TrainingYear){return modulesForYear(year).filter(m=>m.semester===null);}
export function coursesForYear(year:TrainingYear){return zurichCourseModules.filter(m=>m.year===year);}
