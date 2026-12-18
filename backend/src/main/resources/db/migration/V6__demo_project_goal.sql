-- Planned project goals are distinct from task coverage and individual competence evidence.
CREATE TABLE demo_project_goal (
    tenant_id TEXT NOT NULL,
    project_key VARCHAR(24) NOT NULL CHECK (project_key IN ('MAILMARMOT','AI_LAB','OTHER')),
    goal_code VARCHAR(4) NOT NULL CHECK (goal_code ~ '^(a[1-7]|b[1-4]|c[1-4]|g[1-6]|h[1-4])$'),
    PRIMARY KEY(tenant_id,project_key,goal_code)
);
ALTER TABLE demo_project_goal ENABLE ROW LEVEL SECURITY;
ALTER TABLE demo_project_goal FORCE ROW LEVEL SECURITY;
CREATE POLICY demo_project_goal_tenant ON demo_project_goal
    USING (tenant_id=current_setting('app.tenant_id',true))
    WITH CHECK (tenant_id=current_setting('app.tenant_id',true));
SELECT set_config('app.tenant_id','demo',true);
INSERT INTO demo_project_goal(tenant_id,project_key,goal_code)
VALUES ('demo','MAILMARMOT','g1'),('demo','MAILMARMOT','g5'),('demo','MAILMARMOT','g6'),('demo','MAILMARMOT','h3');
