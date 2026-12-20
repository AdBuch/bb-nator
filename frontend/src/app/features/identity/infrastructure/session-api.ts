import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { switchMap } from 'rxjs';
import {Overview} from '../pages/learning-overview';
import { SessionUser } from '../domain/session';

@Injectable({providedIn:'root'})
export class SessionApi {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/v1/session';

  overview(params:Record<string,string|number>={}){return this.http.get<Overview>('/api/v1/learning/overview',{params});}

  me() { return this.http.get<SessionUser>(this.base + '/me'); }

  login(username: string, password: string) {
    return this.http.get<{token: string}>(this.base + '/csrf').pipe(
      switchMap(csrf => this.http.post<SessionUser>(this.base + '/login', {username, password},
        {headers: {'X-XSRF-TOKEN': csrf.token}}))
    );
  }

  logout() {
    return this.http.get<{token: string}>(this.base + '/csrf').pipe(
      switchMap(csrf => this.http.post<void>(this.base + '/logout', null,
        {headers: {'X-XSRF-TOKEN': csrf.token}}))
    );
  }
}
