import {describe,it,expect} from 'vitest';
import {zurichSchoolModules,zurichCourseModules,learningYear,modulesForSemester,modulesForYear,coursesForYear,zurichSchoolSource,zurichCourseSource} from './zurich-module-plan';
describe('Zürich reference plan',()=>{
 it('preserves 24 distinct school IDs and seven distinct historical course IDs',()=>{
  expect(zurichSchoolModules).toHaveLength(24);
  expect(new Set(zurichSchoolModules.map(m=>m.code)).size).toBe(24);
  expect(zurichCourseModules).toHaveLength(7);
  expect(new Set(zurichCourseModules.map(m=>m.code)).size).toBe(7);
  expect(zurichCourseModules.reduce((s,m)=>s+m.days,0)).toBe(35);
 });
 it('uses the TBZ 2023 allocation including the documented 165/346 swap',()=>{
  expect(modulesForSemester(3).map(m=>m.code)).toEqual(['346','426','320','322']);
  expect(modulesForSemester(4).map(m=>m.code)).toEqual(['347','254','165','114']);
  expect(modulesForSemester(1).map(m=>m.code)).toEqual(['162','431','231','319']);
 });
 it('matches the visually checked TBZ third-year rows',()=>{
  expect(modulesForYear(3)).toHaveLength(4);
  expect(modulesForSemester(5).map(m=>m.code)).toEqual(['450','306']);
  expect(modulesForSemester(6).map(m=>m.code)).toEqual(['183','323']);
 });
 it('keeps historical course years and separate non-binding semester suggestions',()=>{
  expect(coursesForYear(1).map(m=>m.code)).toEqual(['187','106']);
  expect(coursesForYear(2).map(m=>m.code)).toEqual(['294','295','210']);
  expect(coursesForYear(4)).toEqual([]);
  expect(coursesForYear(2).map(m=>m.suggestedSemester)).toEqual([4,3,3]);
  for(const m of zurichCourseModules)expect(learningYear(m.suggestedSemester)).toBe(m.year);
  expect(zurichSchoolSource.id).not.toBe(zurichCourseSource.id);
  expect(zurichCourseSource.version).toBe('Kursjahr 2024/25');
 });
 it('derives context only for a valid semester',()=>{
  expect([1,2,3,4,5,6,7,8].map(learningYear)).toEqual([1,1,2,2,3,3,4,4]);
  for(const s of [null,0,9,1.5,NaN])expect(learningYear(s)).toBeNull();
 });
});
