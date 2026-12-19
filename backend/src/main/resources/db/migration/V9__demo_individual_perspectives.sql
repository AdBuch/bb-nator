-- Synthetic planning only. No grades, attendance, personal records or actual course results.
ALTER TABLE demo_learner ADD CONSTRAINT demo_learner_id_tenant_unique UNIQUE(id,tenant_id);
CREATE TABLE demo_plan_goal (
    id UUID PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    learner_id UUID NOT NULL,
    perspective VARCHAR(16) NOT NULL CHECK(perspective IN ('COMPANY','MENTOR','APPRENTICE','LEARNING_PATH','UEK','SCHOOL')),
    title VARCHAR(160) NOT NULL,
    reference_code VARCHAR(4) CHECK(reference_code ~ '^(a[1-7]|b[1-4]|c[1-4]|g[1-6]|h[1-4])$'),
    target_date DATE,
    state VARCHAR(16) NOT NULL CHECK(state IN ('PROPOSED','PLANNED','ARCHIVED')),
    revision INTEGER NOT NULL DEFAULT 0 CHECK(revision>=0),
    FOREIGN KEY(learner_id,tenant_id) REFERENCES demo_learner(id,tenant_id)
);
CREATE INDEX demo_plan_goal_learner ON demo_plan_goal(tenant_id,learner_id,perspective);
ALTER TABLE demo_plan_goal ENABLE ROW LEVEL SECURITY;
ALTER TABLE demo_plan_goal FORCE ROW LEVEL SECURITY;
CREATE POLICY demo_plan_goal_tenant ON demo_plan_goal
    USING (tenant_id=current_setting('app.tenant_id',true))
    WITH CHECK (tenant_id=current_setting('app.tenant_id',true));
SELECT set_config('app.tenant_id','demo',true);
INSERT INTO demo_plan_goal(id,tenant_id,learner_id,perspective,title,reference_code,target_date,state) VALUES
('30000000-0000-4000-8000-000000000001','demo','00000000-0000-4000-8000-000000000001','COMPANY','Demo: Testbare Software entwickeln','g5',NULL,'PLANNED'),
('30000000-0000-4000-8000-000000000002','demo','00000000-0000-4000-8000-000000000001','MENTOR','Demo: Review selbständig vorbereiten','g6',NULL,'PLANNED'),
('30000000-0000-4000-8000-000000000003','demo','00000000-0000-4000-8000-000000000001','APPRENTICE','Demo: Datenbanken vertiefen','c2',NULL,'PROPOSED'),
('30000000-0000-4000-8000-000000000004','demo','00000000-0000-4000-8000-000000000001','LEARNING_PATH','Demo: MailMarmot-Anforderungen verstehen','g1',NULL,'PLANNED'),
('30000000-0000-4000-8000-000000000005','demo','00000000-0000-4000-8000-000000000001','UEK','Demo: Nächsten üK abstimmen',NULL,NULL,'PLANNED'),
('30000000-0000-4000-8000-000000000006','demo','00000000-0000-4000-8000-000000000001','SCHOOL','Demo: Schulmodul besprechen',NULL,NULL,'PLANNED');
