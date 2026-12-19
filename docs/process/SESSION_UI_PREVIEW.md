# Authenticated UI preview (v0.2)

The Angular shell probes the existing synthetic demo endpoint. Only an actual success enables fictional demo data. A 401/403 opens the session UI; other failures show a retry state. No data access is granted by UI role projection. In authenticated mode, the session is restored via GET /api/v1/session/me, sign-in/out use the session controller with a fresh CSRF token. Passwords are not persisted by application code. BB_LEAD and MENTOR get the trainer shell; APPRENTICE gets the learner shell. ADMIN/AUDITOR do not implicitly get educational views. Games use browser-local records without account binding. Do not use shared browsers for private activity.

## Manual smoke (fictional LDAP test identity only)
- With demo profile, existing task preview and games must still work without login.
- With demo disabled, expect login; invalid credentials or inactive account rejected, directory unavailable shown as unavailable.
- Login with apprentice; mentor navigation absent. Login with assigned mentor/BB lead; learner navigation absent unless role granted. Technical administrator gets no educational navigation.
- Refresh restores session, logout clears it; subsequent refresh requires login. Expired/deactivated session is denied by API.
- Simulate disconnected backend: no demo data or fallback to a fictional profile.

The session UI is not authorization for educational CRUD. Actual account administration, rate limiting, audit, secure cookie/HTTPS verification, learner/mentor-scoped endpoints and privacy gate remain before a real-data pilot. No production deployment or private directory test is implied.
