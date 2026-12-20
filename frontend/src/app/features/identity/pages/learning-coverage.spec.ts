import {describe,expect,it} from 'vitest';
import {mappedReferences} from './learning-coverage';
describe('explicit learning reference coverage',()=>{
 it('combines direct and indirect goal mappings without counting drafts or duplicates',()=>{
  const goals=[{id:'goal-1',referenceCode:'g6'},{id:'goal-2',referenceCode:'c2'},{id:'goal-3',referenceCode:null}];
  const tasks=[
   {status:'ASSIGNED',referenceCodes:[],goalIds:['goal-1']},
   {status:'DONE',referenceCodes:['g6','g5'],goalIds:['goal-3']},
   {status:'DRAFT',referenceCodes:['h1'],goalIds:['goal-2']},
   {status:'IN_PROGRESS',referenceCodes:[],goalIds:['missing']}
  ];
  expect([...mappedReferences(tasks,goals)].sort()).toEqual(['g5','g6']);
 });
});
