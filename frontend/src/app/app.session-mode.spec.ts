import '@angular/compiler';
import { Injector, runInInjectionContext } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { of, throwError, Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { App } from './app';
function setup(response:ReturnType<typeof of>|ReturnType<typeof throwError>|Subject<unknown>) {
 const http={get:vi.fn().mockReturnValueOnce(response).mockReturnValue(of([]))};
 const injector=Injector.create({providers:[{provide:HttpClient,useValue:http}]});
 return {app:runInInjectionContext(injector,()=>new App()),http};
}
describe('App demo/session mode',()=>{
 it('only enables demo after a successful demo endpoint response',()=>{
   const pending=new Subject<unknown>();const {app,http}=setup(pending);expect(app.mode()).toBe('loading');expect(app.demoEnabled()).toBe(false);
   pending.next([]);pending.complete();expect(app.mode()).toBe('demo');expect(app.demoEnabled()).toBe(true);expect(http.get).toHaveBeenCalledWith('/api/v1/demo/tasks');
 });
 it.each([401,403])('selects authenticated mode on denial (%i)',status=>{
   const {app,http}=setup(throwError(()=>({status})));expect(app.mode()).toBe('session');expect(app.demoEnabled()).toBe(false);expect(http.get).toHaveBeenCalledTimes(1);
 });
 it.each([0,404,500,503])('never shows demo or login on non-auth failures (%i)',status=>{
   const {app,http}=setup(throwError(()=>({status})));expect(app.mode()).toBe('unavailable');expect(app.demoEnabled()).toBe(false);expect(http.get).toHaveBeenCalledTimes(1);
 });
 it('distinguishes unavailable tasks from a genuinely empty list and ignores stale responses',()=>{
   const {app,http}=setup(of([]));expect(app.taskLoad()).toBe('ready');
   const old=new Subject<unknown>();
   http.get.mockReturnValueOnce(of([])).mockReturnValueOnce(old);
   app.reload();expect(app.taskLoad()).toBe('loading');
   http.get.mockReturnValueOnce(of([])).mockReturnValueOnce(throwError(()=>({status:500})));
   app.reload();expect(app.taskLoad()).toBe('error');
   old.next([]);old.complete();expect(app.taskLoad()).toBe('error');
   app.reload();expect(app.taskLoad()).toBe('ready');
 });
 it('clears demo data when a later reload is denied',()=>{
   const {app,http}=setup(of([{id:'x',name:'Demo',semester:2}]));expect(app.learners()).toHaveLength(1);
   http.get.mockReturnValueOnce(throwError(()=>({status:403})));app.reload();expect(app.mode()).toBe('session');expect(app.learners()).toEqual([]);expect(app.tasks()).toEqual([]);expect(app.demoEnabled()).toBe(false);
 });
});
