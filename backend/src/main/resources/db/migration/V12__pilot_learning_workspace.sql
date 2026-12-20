-- All workspace records are Class B, learner-owned and shared only with assigned mentors.
CREATE TABLE learning_plan_version (
 tenant_id TEXT NOT NULL, learner_id UUID NOT NULL, version_key VARCHAR(80) NOT NULL REFERENCES education_catalog.version(version_key),
 PRIMARY KEY(tenant_id,learner_id), FOREIGN KEY(learner_id,tenant_id) REFERENCES app_user(id,tenant_id)
);
CREATE TABLE learning_goal (
 id UUID PRIMARY KEY, tenant_id TEXT NOT NULL, learner_id UUID NOT NULL,
 perspective VARCHAR(16) NOT NULL CHECK(perspective IN ('COMPANY','MENTOR','APPRENTICE','LEARNING_PATH','UEK','SCHOOL')),
 title VARCHAR(160) NOT NULL, reference_code VARCHAR(4) CHECK(reference_code ~ '^(a[1-7]|b[1-4]|c[1-4]|g[1-6]|h[1-4])$'),
 semester SMALLINT NOT NULL CHECK(semester BETWEEN 1 AND 8), due_date DATE,
 state VARCHAR(16) NOT NULL CHECK(state IN ('PROPOSED','PLANNED','ARCHIVED')),
 revision INTEGER NOT NULL DEFAULT 0 CHECK(revision>=0), UNIQUE(id,tenant_id,learner_id),
 FOREIGN KEY(learner_id,tenant_id) REFERENCES app_user(id,tenant_id)
);
CREATE TABLE learning_task (
 id UUID PRIMARY KEY, tenant_id TEXT NOT NULL, learner_id UUID NOT NULL,
 title VARCHAR(160) NOT NULL, purpose VARCHAR(1000) NOT NULL, criteria VARCHAR(2000) NOT NULL,
 project_key VARCHAR(20) NOT NULL CHECK(project_key IN ('MAILMARMOT','AI_LAB','OTHER')),
 planned_minutes INT NOT NULL CHECK(planned_minutes BETWEEN 15 AND 2400 AND planned_minutes%15=0),
 due_date DATE, semester SMALLINT NOT NULL CHECK(semester BETWEEN 1 AND 8),
 status VARCHAR(16) NOT NULL CHECK(status IN ('DRAFT','ASSIGNED','IN_PROGRESS','BLOCKED','IN_REVIEW','DONE')),
 revision INT NOT NULL DEFAULT 0 CHECK(revision>=0), updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(id,tenant_id,learner_id), FOREIGN KEY(learner_id,tenant_id) REFERENCES app_user(id,tenant_id)
);
CREATE TABLE learning_task_reference (
 task_id UUID NOT NULL, tenant_id TEXT NOT NULL, learner_id UUID NOT NULL,
 code VARCHAR(4) NOT NULL CHECK(code ~ '^(a[1-7]|b[1-4]|c[1-4]|g[1-6]|h[1-4])$'),
 PRIMARY KEY(task_id,code), FOREIGN KEY(task_id,tenant_id,learner_id) REFERENCES learning_task(id,tenant_id,learner_id)
);
CREATE TABLE learning_task_goal (
 task_id UUID NOT NULL, goal_id UUID NOT NULL, tenant_id TEXT NOT NULL, learner_id UUID NOT NULL,
 PRIMARY KEY(task_id,goal_id), FOREIGN KEY(task_id,tenant_id,learner_id) REFERENCES learning_task(id,tenant_id,learner_id),
 FOREIGN KEY(goal_id,tenant_id,learner_id) REFERENCES learning_goal(id,tenant_id,learner_id)
);
CREATE TABLE learning_feedback (
 id UUID PRIMARY KEY, tenant_id TEXT NOT NULL, learner_id UUID NOT NULL, task_id UUID,
 author_id UUID NOT NULL, kind VARCHAR(16) NOT NULL CHECK(kind IN ('QUESTION','BLOCKER','REVIEW','PLATFORM')),
 message VARCHAR(2000) NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
 CHECK((kind='PLATFORM')=(task_id IS NULL)),
 FOREIGN KEY(learner_id,tenant_id) REFERENCES app_user(id,tenant_id),
 FOREIGN KEY(author_id,tenant_id) REFERENCES app_user(id,tenant_id),
 FOREIGN KEY(task_id,tenant_id,learner_id) REFERENCES learning_task(id,tenant_id,learner_id)
);
CREATE TABLE learning_change (
 id UUID PRIMARY KEY, tenant_id TEXT NOT NULL, learner_id UUID NOT NULL, actor_id UUID NOT NULL,
 target_id UUID NOT NULL, action VARCHAR(24) NOT NULL, revision INT NOT NULL CHECK(revision>=0),
 happened_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(learner_id,tenant_id) REFERENCES app_user(id,tenant_id),
 FOREIGN KEY(actor_id,tenant_id) REFERENCES app_user(id,tenant_id)
);
CREATE INDEX learning_change_owner ON learning_change(tenant_id,learner_id,happened_at DESC);
CREATE INDEX learning_goal_owner ON learning_goal(tenant_id,learner_id);
CREATE INDEX learning_task_owner ON learning_task(tenant_id,learner_id,status);
CREATE INDEX learning_feedback_owner ON learning_feedback(tenant_id,learner_id,created_at DESC);
DO $rls$
DECLARE tab text;
BEGIN
 FOREACH tab IN ARRAY ARRAY['learning_plan_version','learning_goal','learning_task','learning_task_reference','learning_task_goal','learning_feedback','learning_change'] LOOP
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',tab);
  EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY',tab);
  EXECUTE format('CREATE POLICY tenant_scope ON %I USING (tenant_id=current_setting(''app.tenant_id'',true)) WITH CHECK (tenant_id=current_setting(''app.tenant_id'',true))',tab);
  EXECUTE format('COMMENT ON TABLE %I IS ''Class B; learner-owned; assigned mentors only''',tab);
 END LOOP;
END
$rls$;
