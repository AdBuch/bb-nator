import {describe,it,expect} from 'vitest';
import {bbwSchoolSource,bbwCohorts,bbwCourseModules,learningYear,schoolModules,coursesForYear,trainingYears,withOverride,overrideSemester} from './zurich-module-plan';
describe('BBW Winterthur cohort reference',()=>{
 it('keeps all four source versions and 24 unique school modules per cohort',()=>{
  expect(bbwCohorts.map(c=>[c.start,c.version,c.page])).toEqual([[2023,4,1],[2024,3,2],[2025,2,3],[2026,1,4]]);
  expect(bbwSchoolSource.versionDate).toBe('28.04.2026');
  for(const cohort of bbwCohorts){
   const modules=trainingYears.flatMap(y=>schoolModules(cohort,y));
   expect(modules).toHaveLength(24);
   expect(new Set(modules.map(m=>m.code)).size).toBe(24);
   expect(modules.every(m=>m.label&&!('semester' in m))).toBe(true);
  }
 });
 it('reflects the BBW and not TBZ year allocation',()=>{
  for(const cohort of bbwCohorts){
   expect(schoolModules(cohort,1).map(m=>m.code)).toContain('114');
   expect(schoolModules(cohort,2).map(m=>m.code)).toContain('122');
   expect(schoolModules(cohort,3).map(m=>m.code)).toEqual(['306','241','183','323']);
   expect(schoolModules(cohort,4).map(m=>m.code)).toEqual(['450','245','321','324']);
  }
 });
 it('keeps the 2024 and 2026 first-year graphic groupings separate',()=>{
  expect(schoolModules(bbwCohorts[1],1).map(m=>m.code)).toEqual(['162','117','231','319','164','114','431','293']);
  expect(schoolModules(bbwCohorts[3],1).map(m=>m.code)).toEqual(['117','162','231','293','114','164','431','319']);
 });
 it('shows exactly seven course references by year but no exact semester or booking',()=>{
  expect(new Set(bbwCourseModules.map(m=>m.code)).size).toBe(7);
  expect(coursesForYear(1).map(m=>m.code)).toEqual(['187','106']);
  expect(coursesForYear(2).map(m=>m.code)).toEqual(['294','210','295']);
  expect(coursesForYear(3).map(m=>m.code)).toEqual(['223','335']);
  expect(coursesForYear(4)).toEqual([]);
  expect(bbwCourseModules.every(m=>!('semester' in m)&&!('suggestedSemester' in m))).toBe(true);
 });
 it('derives year context only from a valid semester',()=>{
  expect([1,2,3,4,5,6,7,8].map(learningYear)).toEqual([1,1,2,2,3,3,4,4]);
  for(const s of [null,0,9,1.5,NaN])expect(learningYear(s)).toBeNull();
 });
});

describe('individual planning overrides',()=>{
 it('changes or clears one module independently without editing the source',()=>{
  const original=[{moduleCode:'106',semester:3}];
  const added=withOverride(original,'114',2);
  expect(overrideSemester(added,'114')).toBe(2);
  const changed=withOverride(added,'106',4);
  expect(overrideSemester(changed,'106')).toBe(4);
  expect(overrideSemester(withOverride(changed,'106',null),'106')).toBeNull();
  expect(original).toEqual([{moduleCode:'106',semester:3}]);
  expect(schoolModules(bbwCohorts[3],1).find(m=>m.code==='114')?.year).toBe(1);
 });
});
