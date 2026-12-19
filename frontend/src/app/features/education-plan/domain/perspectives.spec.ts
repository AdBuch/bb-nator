import {describe,it,expect} from 'vitest';
import {upcoming,type PerspectiveGoal} from './perspectives';
const goal=(id:string,perspective:PerspectiveGoal['perspective'],targetDate:string|null,state:PerspectiveGoal['state']='PLANNED'):PerspectiveGoal=>({id,learnerId:'demo',perspective,targetDate,state,revision:0,title:id,referenceCode:null});
describe('planned course preview',()=>{
 it('shows only future or current planned external learning dates; not past, archive, proposal or unknown dates',()=>{
  const rows=[goal('past','UEK','2026-12-18'),goal('today','SCHOOL','2026-12-19'),goal('later','UEK','2027-01-04'),goal('none','UEK',null),goal('archived','UEK','2026-12-20','ARCHIVED'),goal('proposal','SCHOOL','2026-12-20','PROPOSED'),goal('team','COMPANY','2026-12-20')];
  expect(upcoming(rows,'2026-12-19').map(g=>g.id)).toEqual(['today','later']);
 });
});
