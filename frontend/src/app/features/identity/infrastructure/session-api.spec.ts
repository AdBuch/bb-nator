import '@angular/compiler';
import { Injector, runInInjectionContext } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { of, Subject, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { SessionApi } from './session-api';

function setup() {
 const http={get:vi.fn(),post:vi.fn()};
 const injector=Injector.create({providers:[{provide:HttpClient,useValue:http}]});
 return {http, api:runInInjectionContext(injector,()=>new SessionApi())};
}
describe('SessionApi HTTP contract',()=>{
 it('fetches CSRF before posting credentials and forwards fresh token',()=>{
   const {http,api}=setup(); const csrf=new Subject<{token:string}>();
   const user={subject:'demo',displayName:'Fiktiv',tenantId:'demo',roles:['APPRENTICE']};
   http.get.mockReturnValue(csrf);http.post.mockReturnValue(of(user));
   const result=vi.fn();api.login('u','pw').subscribe(result);
   expect(http.get).toHaveBeenCalledWith('/api/v1/session/csrf');
   expect(http.post).not.toHaveBeenCalled();
   csrf.next({token:'csrf-login'});csrf.complete();
   expect(http.post).toHaveBeenCalledWith('/api/v1/session/login',{username:'u',password:'pw'},{headers:{'X-XSRF-TOKEN':'csrf-login'}});
   expect(result).toHaveBeenCalledWith(user);
 });
 it('requests a fresh token for logout and propagates POST failure',()=>{
   const {http,api}=setup();const failure={status:403};const error=vi.fn();
   http.get.mockReturnValue(of({token:'csrf-logout'}));http.post.mockReturnValue(throwError(()=>failure));
   api.logout().subscribe({error});
   expect(http.get).toHaveBeenCalledWith('/api/v1/session/csrf');
   expect(http.post).toHaveBeenCalledWith('/api/v1/session/logout',null,{headers:{'X-XSRF-TOKEN':'csrf-logout'}});
   expect(error).toHaveBeenCalledWith(failure);
 });
 it('does not post credentials when CSRF fails and restores via me',()=>{
   const {http,api}=setup();const failure={status:503};const error=vi.fn();
   http.get.mockReturnValueOnce(throwError(()=>failure)).mockReturnValueOnce(of({subject:'restored'}));
   api.login('u','pw').subscribe({error});expect(http.post).not.toHaveBeenCalled();expect(error).toHaveBeenCalledWith(failure);
   const result=vi.fn();api.me().subscribe(result);
   expect(http.get).toHaveBeenLastCalledWith('/api/v1/session/me');expect(result).toHaveBeenCalledWith({subject:'restored'});
 });
});
