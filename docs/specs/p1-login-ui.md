# p1-login-ui: Login, app shell and role-based start page

| | |
| --- | --- |
| Feature | [F01](../features/F01-identitaet-anmeldung.md) |
| Release branch | release/0.2-learning-path |
| Depends on | p1-account-status |
| Human gate | no |

## Goal
A person can open BB-NATOR in the browser, sign in with the company account, and lands on the page for their role. Without this nobody can use the real (non-demo) application.

## Current state
- The Angular app is a single component (`frontend/src/app/app.ts` + `app.html`) that only shows the demo (calls `/api/v1/demo/**`, local updater on `127.0.0.1:8766`).
- `app.config.ts`: zoneless change detection, `provideHttpClient()`; no router.
- Backend session API: `GET /api/v1/session/csrf` sets cookie `XSRF-TOKEN`; `POST /api/v1/session/login` expects header `X-XSRF-TOKEN`; `GET /me`; `POST /logout`. After p1-account-status, responses contain `status`.

## Scope
1. Router (`provideRouter`) and folder structure `frontend/src/app/features/<area>/` and `frontend/src/app/core/`.
2. Move the current demo UI unchanged into `features/demo/demo.component.ts` at route `/demo`.
3. Start logic (`core/startup`): call `GET /api/v1/demo/learners`. 200 → demo mode, redirect to `/demo`, no login. Any other result → normal mode.
4. `core/session.service.ts` (signals):
   - `load()`: `GET /me`; 401 → signed out.
   - `login(username, password)`: first `GET /csrf`, then `POST /login`. `provideHttpClient(withXsrfConfiguration({cookieName: 'XSRF-TOKEN', headerName: 'X-XSRF-TOKEN'}))`.
   - `logout()`: `POST /logout`, clear state, navigate to `/login`.
5. Routes:
   | Path | Who | Content |
   | --- | --- | --- |
   | `/login` | signed out | form |
   | `/warten` | status PENDING | "Dein Konto wartet auf Freigabe durch die Berufsbildung." plus logout |
   | `/app` | ACTIVE | shell with top navigation, user name, logout |
   | `/app/mentor` | MENTOR | placeholder "Mentor-Cockpit folgt" (replaced in p1-home-views) |
   | `/app/lernende` | APPRENTICE | placeholder |
   | `/app/verwaltung` | BB_LEAD or ADMIN | placeholder (p1-user-admin) |
   | `/app/audit` | ADMIN or AUDITOR | placeholder (p1-audit-log) |
   - Start page after login: first matching of MENTOR → APPRENTICE → BB_LEAD → ADMIN → AUDITOR. Navigation shows every area the user's roles allow.
   - Guards: `authGuard` (signed in), `statusGuard` (PENDING → `/warten`), `roleGuard(roles)` (else `/app`).
6. HTTP interceptor: a 401 on any API call (except `/me` during startup) clears the session and navigates to `/login?weiter=<current path>`; after login go back to that path if allowed, else the start page. Only same-origin relative paths are accepted for `weiter`.
7. Login form texts (German, Swiss spelling):
   - Labels "Benutzername", "Passwort", button "Anmelden".
   - 401: "Benutzername oder Passwort ist falsch."
   - 403 `account_disabled`: "Dieses Konto ist gesperrt. Bitte wende dich an die Berufsbildung."
   - 503: "Die Anmeldung ist im Moment nicht möglich. Bitte versuche es später nochmals."
   - Button disabled while the request runs; password field cleared after an error.
8. Accessibility: visible labels bound to inputs, error in an `aria-live="polite"` region and focus moved to it, full keyboard use, visible focus ring, contrast AA, page `<title>` per route.
9. Minimal shared styles in `styles.css`; no UI library.

## Non-goals
- No "remember me", no password reset (LDAP owns passwords).
- No content on the role pages beyond placeholders.
- No change to the local updater; it stays a demo-only feature.

## Security and privacy rules
- Never store the password or session data in `localStorage`/`sessionStorage`. Role and status live in memory only and are re-read from `/me` on reload.
- The frontend only hides navigation; the backend remains the only place that authorises (no security logic only in guards).
- `weiter` parameter: only paths starting with `/app`; reject absolute URLs and `//` (open-redirect test).

## Acceptance criteria
- **AC1** In demo mode the existing demo appears at `/demo` and works as before; no login form is shown.
- **AC2** In normal mode an unauthenticated visit to `/app/...` leads to `/login`; after login the user returns to the requested page if their roles allow it.
- **AC3** Login sends the CSRF header; a successful login of an ACTIVE mentor lands on `/app/mentor`, of an apprentice on `/app/lernende`.
- **AC4** A PENDING user lands on `/warten` and can log out; no other route is reachable.
- **AC5** The three error cases show the texts above and announce them to screen readers.
- **AC6** A 401 during use returns to `/login?weiter=...`; `weiter=https://evil.example` and `weiter=//evil.example` are ignored.
- **AC7** Logout calls the backend, clears state and shows `/login`.

## Verification
- `cd frontend && npm ci && npm run test:ci && npm run build`
- Vitest tests for `SessionService`, the three guards, the interceptor and the `weiter` validation; component test for the login form error states.
- `bash scripts/smoke.sh` in demo mode still passes.

## Implementation notes
_Filled in by the builder._
