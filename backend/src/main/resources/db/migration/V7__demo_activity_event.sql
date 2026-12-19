-- Synthetic learning timeline only; NEVER enable demo for actual learners.
ALTER TABLE demo_learner ADD CONSTRAINT demo_learner_id_tenant_unique UNIQUE(id,tenant_id);
CREATE TABLE demo_activity_event (
 id UUID PRIMARY KEY,
 tenant_id TEXT NOT NULL,
 learner_id UUID NOT NULL,
 occurred_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
 source VARCHAR(16) NOT NULL CHECK(source IN ('BBNATOR','JIRA','GITLAB','CI','GIT_GAME','SQL_GAME')),
 kind VARCHAR(24) NOT NULL CHECK(kind IN ('TASK_ASSIGNED','STATUS_CHANGED','MAPPING_CHANGED','EXTERNAL_EXAMPLE','GAME_SHARED')),
 title VARCHAR(160) NOT NULL,
 detail VARCHAR(240) NOT NULL,
 origin VARCHAR(24) NOT NULL CHECK(origin IN ('DEMO_WORKFLOW','SYNTHETIC_EXAMPLE','VOLUNTARY_SHARE')),
 reference VARCHAR(80),
 FOREIGN KEY(learner_id,tenant_id) REFERENCES demo_learner(id,tenant_id) ON DELETE CASCADE
);
CREATE INDEX demo_activity_day ON demo_activity_event(tenant_id,occurred_at DESC);
CREATE INDEX demo_activity_learner_day ON demo_activity_event(tenant_id,learner_id,occurred_at DESC);
CREATE UNIQUE INDEX demo_activity_shared_game ON demo_activity_event(tenant_id,learner_id,source,reference) WHERE kind='GAME_SHARED';
ALTER TABLE demo_activity_event ENABLE ROW LEVEL SECURITY;
ALTER TABLE demo_activity_event FORCE ROW LEVEL SECURITY;
CREATE POLICY demo_activity_tenant ON demo_activity_event
 USING(tenant_id=current_setting('app.tenant_id',true))
 WITH CHECK(tenant_id=current_setting('app.tenant_id',true));
-- Explicit synthetic examples dated at installation, NOT observed outside activity.
SELECT set_config('app.tenant_id','demo',true);
INSERT INTO demo_activity_event(id,tenant_id,learner_id,source,kind,title,detail,origin,reference)
SELECT '70000000-0000-4000-8000-000000000001',tenant_id,id,'JIRA','EXTERNAL_EXAMPLE','EDU-Demo-42: API-Aufgabe','Beispiel: Ticket in Review','SYNTHETIC_EXAMPLE','EDU-DEMO-42'
FROM demo_learner WHERE id='00000000-0000-4000-8000-000000000001';
INSERT INTO demo_activity_event(id,tenant_id,learner_id,source,kind,title,detail,origin,reference)
SELECT '70000000-0000-4000-8000-000000000002',tenant_id,id,'GITLAB','EXTERNAL_EXAMPLE','MailMarmot: Merge Request','Beispiel: Review eingereicht','SYNTHETIC_EXAMPLE','DEMO-MR-1'
FROM demo_learner WHERE id='00000000-0000-4000-8000-000000000001';
INSERT INTO demo_activity_event(id,tenant_id,learner_id,source,kind,title,detail,origin,reference)
SELECT '70000000-0000-4000-8000-000000000003',tenant_id,id,'CI','EXTERNAL_EXAMPLE','MailMarmot: Integrationstests','Beispiel: Pipeline erfolgreich','SYNTHETIC_EXAMPLE','DEMO-CI-1'
FROM demo_learner WHERE id='00000000-0000-4000-8000-000000000001';
