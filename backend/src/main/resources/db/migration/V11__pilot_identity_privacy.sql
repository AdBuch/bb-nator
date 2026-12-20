-- Strengthen the existing identity relations: tenant IDs must match the referenced users.
ALTER TABLE app_user ADD CONSTRAINT app_user_id_tenant_unique UNIQUE(id,tenant_id);
ALTER TABLE role_assignment ADD CONSTRAINT role_assignment_user_tenant_fk FOREIGN KEY(user_id,tenant_id) REFERENCES app_user(id,tenant_id);
ALTER TABLE mentor_assignment ADD CONSTRAINT mentor_assignment_mentor_tenant_fk FOREIGN KEY(mentor_id,tenant_id) REFERENCES app_user(id,tenant_id);
ALTER TABLE mentor_assignment ADD CONSTRAINT mentor_assignment_apprentice_tenant_fk FOREIGN KEY(apprentice_id,tenant_id) REFERENCES app_user(id,tenant_id);

-- Class B, owned by the apprentice, visible to self and assigned mentors.
CREATE TABLE pilot_apprentice_profile (
 tenant_id TEXT NOT NULL,
 user_id UUID NOT NULL,
 cohort_id VARCHAR(32) NOT NULL CHECK(cohort_id IN ('bbw-app2023-v4','bbw-app2024-v3','bbw-app2025-v2','bbw-app2026-v1')),
 semester SMALLINT NOT NULL CHECK(semester BETWEEN 1 AND 8),
 revision INTEGER NOT NULL CHECK(revision>0),
 visibility VARCHAR(24) NOT NULL DEFAULT 'SHARED_WITH_MENTORS' CHECK(visibility='SHARED_WITH_MENTORS'),
 PRIMARY KEY(tenant_id,user_id),
 FOREIGN KEY(user_id,tenant_id) REFERENCES app_user(id,tenant_id)
);
-- Class A audit metadata; no names, LDAP subjects, passwords, profile or task content.
CREATE TABLE pilot_access_event (
 id UUID PRIMARY KEY,
 tenant_id TEXT NOT NULL,
 actor_id UUID NOT NULL,
 target_id UUID NOT NULL,
 mentor_id UUID,
 action VARCHAR(32) NOT NULL CHECK(action IN ('ACCOUNT_CREATED','ACCOUNT_DEACTIVATED','ASSIGNMENT_CREATED','ASSIGNMENT_REVOKED','PROFILE_READ','PROFILE_UPDATED')),
 occurred_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(actor_id,tenant_id) REFERENCES app_user(id,tenant_id),
 FOREIGN KEY(target_id,tenant_id) REFERENCES app_user(id,tenant_id),
 FOREIGN KEY(mentor_id,tenant_id) REFERENCES app_user(id,tenant_id),
 CHECK((action IN ('ASSIGNMENT_CREATED','ASSIGNMENT_REVOKED')) = (mentor_id IS NOT NULL))
);
CREATE INDEX pilot_access_event_tenant_time ON pilot_access_event(tenant_id,occurred_at DESC,id DESC);
CREATE INDEX pilot_access_event_tenant_action_time ON pilot_access_event(tenant_id,action,occurred_at DESC,id DESC);
-- One append-only event per actor/target/UTC day; no UPDATE privilege required.
CREATE UNIQUE INDEX pilot_profile_read_daily ON pilot_access_event
 (tenant_id,actor_id,target_id,((occurred_at AT TIME ZONE 'UTC')::date))
 WHERE action='PROFILE_READ';
ALTER TABLE pilot_apprentice_profile ENABLE ROW LEVEL SECURITY;
ALTER TABLE pilot_apprentice_profile FORCE ROW LEVEL SECURITY;
CREATE POLICY pilot_profile_tenant ON pilot_apprentice_profile USING(tenant_id=current_setting('app.tenant_id',true)) WITH CHECK(tenant_id=current_setting('app.tenant_id',true));
ALTER TABLE pilot_access_event ENABLE ROW LEVEL SECURITY;
ALTER TABLE pilot_access_event FORCE ROW LEVEL SECURITY;
CREATE POLICY pilot_audit_tenant ON pilot_access_event USING(tenant_id=current_setting('app.tenant_id',true)) WITH CHECK(tenant_id=current_setting('app.tenant_id',true));
COMMENT ON TABLE app_user IS 'Class A: technical identity; ADMIN';
COMMENT ON TABLE role_assignment IS 'Class A: technical access roles; ADMIN';
COMMENT ON TABLE mentor_assignment IS 'Class B: training assignment; BB_LEAD and assigned relationship';
COMMENT ON TABLE pilot_apprentice_profile IS 'Class B: owner user_id; SHARED_WITH_MENTORS';
COMMENT ON TABLE pilot_access_event IS 'Class A: restricted audit metadata; append-only runtime role';
