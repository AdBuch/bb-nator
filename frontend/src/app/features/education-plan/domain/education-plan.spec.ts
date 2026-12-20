import {describe,expect,it} from 'vitest';
import {summarize,linkedCount,learnerMatrix,areaSummaries,type Coverage,type MappedTask} from './education-plan';
const row=(code:string,values:Partial<Coverage>):Coverage=>({goal:{code,area:'G',label:'Demo'},assigned:0,inProgress:0,inReview:0,done:0,verifiedTaskEvidence:0,...values});
describe('reference coverage',()=>{
 it('counts unique references, not sum of task links',()=>{
   const rows=[row('g1',{assigned:4}), row('g2',{done:2,verifiedTaskEvidence:1}),row('g3',{})];
   expect(summarize(rows)).toEqual({total:3,mapped:2,completed:1,verifiedEvidence:1});
   expect(linkedCount(rows[0])).toBe(4);
 });
 it('keeps done separate from verified task evidence',()=>{
   expect(summarize([row('g1',{done:1})])).toEqual({total:1,mapped:1,completed:1,verifiedEvidence:0});
 });
});

describe('team matrix and competence worlds',()=>{
 const learners=[{id:'a',name:'Alex',semester:2},{id:'b',name:'Robin',semester:6},{id:'c',name:'Sam',semester:1}];
 const goals=[row('g1',{}).goal,row('g2',{}).goal];
 const task=(id:string,learnerId:string,goalCodes:string[],projectKey:string,status='ASSIGNED',evidence='MISSING'):MappedTask=>({id,learnerId,goalCodes,projectKey,status,evidence,title:id});
 const tasks=[task('1','a',['g1','g2'],'MAILMARMOT','DONE','VERIFIED'),task('2','b',['g1'],'AI_LAB','DONE'),task('3','a',['g1'],'MAILMARMOT','IN_REVIEW'),task('4','unknown',['g1'],'MAILMARMOT')];
 it('isolates each learner and project and retains learners with no linked tasks',()=>{
   const matrix=learnerMatrix(goals,learners,tasks,'MAILMARMOT');
   expect(matrix[0].cells.map(c=>[c.learner.id,linkedCount(c.coverage),c.coverage.verifiedTaskEvidence])).toEqual([['a',2,1],['b',0,0],['c',0,0]]);
   expect(matrix[1].cells[0].coverage.done).toBe(1);
 });
 it('does not treat completed but unverified tasks as verified evidence',()=>{
   const matrix=learnerMatrix(goals,learners,tasks,'');
   expect(matrix[0].cells[1].coverage.done).toBe(1);
   expect(matrix[0].cells[1].coverage.verifiedTaskEvidence).toBe(0);
 });
 it('counts reference coverage within each area, not task total or competence',()=>{
   const result=areaSummaries([row('g1',{assigned:9}),row('g2',{done:1,verifiedTaskEvidence:1})]);
   expect(result.find(a=>a.code==='G')).toMatchObject({total:2,mapped:2,verifiedEvidence:1});
   expect(result.find(a=>a.code==='C')).toMatchObject({total:0,mapped:0});
 });
});
