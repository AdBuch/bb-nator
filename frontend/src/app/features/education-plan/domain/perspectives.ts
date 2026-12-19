export const perspectives=[
 {key:'COMPANY',title:'Betrieb',description:'Technologien, Standards und Projektziele'},
 {key:'MENTOR',title:'Berufsbildner-Vision',description:'Qualität, Eigenständigkeit und AI-Kompetenz'},
 {key:'APPRENTICE',title:'Meine Vision',description:'Interessen, Ideen und eigene Lernziele'},
 {key:'LEARNING_PATH',title:'Betrieblicher Lehrpfad',description:'Semester, Meilensteine und Lernaufgaben'},
 {key:'UEK',title:'üK & Kalender',description:'Kursplanung, keine amtlichen Resultate'},
 {key:'SCHOOL',title:'Berufsfachschule',description:'Schulische Ziele, keine Zeugnisnoten'}
] as const;
export type Perspective=typeof perspectives[number]['key'];
export type PlanningState='PROPOSED'|'PLANNED'|'ARCHIVED';
export interface PerspectiveGoal{ id:string;learnerId:string;perspective:Perspective;title:string;referenceCode:string|null;targetDate:string|null;state:PlanningState;revision:number; }
export function upcoming(goals:readonly PerspectiveGoal[],today:string){
 return goals.filter(g=>g.state==='PLANNED'&&(g.perspective==='UEK'||g.perspective==='SCHOOL')&&g.targetDate!==null&&g.targetDate>=today)
   .sort((a,b)=>a.targetDate!.localeCompare(b.targetDate!)||a.id.localeCompare(b.id));
}
