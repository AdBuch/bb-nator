import '@angular/compiler';
import { Injector, runInInjectionContext } from '@angular/core';
import { of, Subject, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { SessionPage } from './session.page';
import { SessionApi } from '../infrastructure/session-api';
const user={subject:'demo',displayName:'Fiktiv',tenantId:'demo',roles:['APPRENTICE']};
const summary={day:'2026-12-20',learners:[],nextTasks:[],reviews:[],activity:[],activityHasMore:false};
const fail=(status:number)=>throwError(()=>({status}));
function setup(initial=of(user)) {
 const api={me:vi.fn().mockReturnValue(initial),login:vi.fn(),logout:vi.fn(),overview:vi.fn().mockReturnValue(of(summary))};
 const injector=Injector.create({providers:[{provide:SessionApi,useValue:api}]});
 return {api,page:runInInjectionContext(injector,()=>new SessionPage())};
}
describe('SessionPage lifecycle',()=>{
 it('loads overview on home, handles date filters and opens only permitted targets',()=>{
  const {page,api}=setup();expect(api.overview).toHaveBeenCalledWith({});expect(page.overview()).toEqual(summary);
  page.select('activity');page.setActivityDay('2026-12-19');expect(api.overview).toHaveBeenLastCalledWith({day:'2026-12-19',offset:0});
  page.openTarget({learnerId:'other',self:false,taskId:'task'});expect(page.view()).toBe('activity');
  page.openTarget({learnerId:'own',self:true,taskId:'task'});expect(page.view()).toBe('learner');expect(page.targetTask()).toBe('task');expect(page.overview()).toBeNull();
 });
 it('cancels a pending overview when opening a workspace',()=>{
  const {page,api}=setup();const pending=new Subject<typeof summary>();api.overview.mockReturnValue(pending);
  page.reloadOverview();expect(page.overviewLoading()).toBe(true);page.openWorkspace('plan');pending.next(summary);
  expect(page.overview()).toBeNull();expect(page.overviewLoading()).toBe(false);
 });
 it('restores the session and learner role',()=>{
   const {page}=setup();expect(page.user()).toEqual(user);expect(page.access().learner).toBe(true);expect(page.checking()).toBe(false);
 });
 it.each([401,403])('opens login when restoration is denied (%i)',status=>{
   const {page}=setup(fail(status));expect(page.user()).toBeNull();expect(page.checking()).toBe(false);expect(page.notice()).toBe('');
 });
 it.each([0,503])('reports outages without granting access (%i)',status=>{
   const {page}=setup(fail(status));expect(page.user()).toBeNull();expect(page.notice()).toContain('nicht möglich');expect(page.checking()).toBe(false);
 });
 it('logs in from denied state and clears the password field',()=>{
   const {page,api}=setup(fail(403));api.login.mockReturnValue(of(user));
   const event={preventDefault:vi.fn()} as unknown as Event;const field={value:'secret'} as HTMLInputElement;
   page.login(event,' u ',field);expect(field.value).toBe('');expect(api.login).toHaveBeenCalledWith('u','secret');expect(page.user()).toEqual(user);expect(page.busy()).toBe(false);
 });
 it('clears account on successful logout',()=>{
   const {page,api}=setup();api.logout.mockReturnValue(of(undefined));page.logout();
   expect(page.user()).toBeNull();expect(page.view()).toBe('account');expect(page.busy()).toBe(false);
 });
 it.each([401,403])('recovers from expired session after logout denial (%i)',status=>{
   const {page,api}=setup();api.logout.mockReturnValue(fail(status));api.me.mockReturnValue(fail(403));page.logout();
   expect(api.me).toHaveBeenCalledTimes(2);expect(page.user()).toBeNull();expect(page.view()).toBe('account');expect(page.notice()).toContain('bereits beendet');
 });
 it('keeps the account and warning when /me confirms an active session',()=>{
   const {page,api}=setup();api.logout.mockReturnValue(fail(403));page.logout();
   expect(page.user()).toEqual(user);expect(page.notice()).toContain('nicht bestätigt');expect(page.busy()).toBe(false);
 });
 it('keeps busy until the recheck completes, preserves warning on outage',()=>{
   const {page,api}=setup();const recheck=new Subject<typeof user>();api.logout.mockReturnValue(fail(403));api.me.mockReturnValue(recheck);
   page.logout();expect(page.busy()).toBe(true);recheck.error({status:503});expect(page.busy()).toBe(false);expect(page.user()).toEqual(user);expect(page.notice()).toContain('nicht bestätigt');
 });
 it('retains identity on network failure without rechecking',()=>{
   const {page,api}=setup();api.logout.mockReturnValue(fail(0));page.logout();
   expect(api.me).toHaveBeenCalledTimes(1);expect(page.user()).toEqual(user);expect(page.notice()).toContain('nicht bestätigt');
 });
});
