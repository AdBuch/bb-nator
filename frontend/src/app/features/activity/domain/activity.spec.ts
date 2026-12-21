import {describe,expect,it} from 'vitest';
import {swissDay,eventTime,filterActivities,type ActivityEvent,type ActivitySource} from './activity';
const event=(source:ActivitySource):ActivityEvent=>({id:source,learnerId:'fictional',occurredAt:'2026-12-18T23:30:00Z',source,kind:'EXTERNAL_EXAMPLE',title:'Demo',detail:'Demo',origin:'SYNTHETIC_EXAMPLE',reference:null});
describe('daily overview',()=>{
 it('uses the Swiss calendar day across UTC midnight and daylight saving',()=>{
  expect(swissDay(new Date('2026-12-18T23:30:00Z'))).toBe('2026-12-19');
  expect(swissDay(new Date('2026-06-18T22:30:00Z'))).toBe('2026-06-19');
  expect(eventTime('2026-12-18T23:30:00Z')).toBe('00:30');
 });
 it('distinguishes task, external, and game sources',()=>{
  const events=['BBNATOR','JIRA','GITLAB','CI','GIT_GAME','SQL_GAME','PROMPT_GAME'].map(s=>event(s as ActivitySource));
  expect(filterActivities(events,'ALL')).toHaveLength(7);
  expect(filterActivities(events,'BBNATOR')).toHaveLength(1);
  expect(filterActivities(events,'EXTERNAL')).toHaveLength(3);
  expect(filterActivities(events,'GAMES')).toHaveLength(3);
 });
});
