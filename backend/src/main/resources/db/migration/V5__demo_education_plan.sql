-- Synthetic reference mapping, not a real learner competence record.
ALTER TABLE demo_task ADD COLUMN project_key VARCHAR(24)
    CHECK (project_key IN ('MAILMARMOT','AI_LAB','OTHER'));
ALTER TABLE demo_task ADD CONSTRAINT demo_task_id_tenant_unique UNIQUE (id,tenant_id);
CREATE TABLE demo_task_goal (
    task_id UUID NOT NULL,
    tenant_id TEXT NOT NULL,
    goal_code VARCHAR(4) NOT NULL CHECK (goal_code ~ '^(a[1-7]|b[1-4]|c[1-4]|g[1-6]|h[1-4])$'),
    PRIMARY KEY(task_id,goal_code),
    FOREIGN KEY(task_id,tenant_id) REFERENCES demo_task(id,tenant_id) ON DELETE CASCADE
);
ALTER TABLE demo_task_goal ENABLE ROW LEVEL SECURITY;
ALTER TABLE demo_task_goal FORCE ROW LEVEL SECURITY;
CREATE POLICY demo_task_goal_tenant ON demo_task_goal
    USING (tenant_id = current_setting('app.tenant_id',true))
    WITH CHECK (tenant_id = current_setting('app.tenant_id',true));
-- Existing synthetic demo tasks only; illustrative mapping, no verification of competence.
SELECT set_config('app.tenant_id','demo',true);
UPDATE demo_task SET project_key='MAILMARMOT' WHERE tenant_id='demo'
    AND id IN ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002');
INSERT INTO demo_task_goal(task_id,tenant_id,goal_code)
SELECT id,tenant_id,'g6' FROM demo_task WHERE tenant_id='demo'
    AND id IN ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002');
INSERT INTO demo_task_goal(task_id,tenant_id,goal_code)
SELECT id,tenant_id,'g5' FROM demo_task WHERE tenant_id='demo'
    AND id='10000000-0000-4000-8000-000000000001';
