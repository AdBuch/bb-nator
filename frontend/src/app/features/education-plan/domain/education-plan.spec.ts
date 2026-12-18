import {describe,expect,it} from 'vitest';
import {summarize,linkedCount,type Coverage} from './education-plan';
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
