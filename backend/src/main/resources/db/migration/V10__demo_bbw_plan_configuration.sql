-- Fictional-only, version-pinned BBW planning. Official catalogue is never edited.
CREATE TABLE demo_bbw_plan (
 tenant_id TEXT NOT NULL,
 learner_id UUID NOT NULL,
 cohort_id VARCHAR(32) NOT NULL CHECK(cohort_id IN ('bbw-app2023-v4','bbw-app2024-v3','bbw-app2025-v2','bbw-app2026-v1')),
 revision INTEGER NOT NULL CHECK(revision>0),
 PRIMARY KEY(tenant_id,learner_id),
 FOREIGN KEY(learner_id,tenant_id) REFERENCES demo_learner(id,tenant_id) ON DELETE CASCADE
);
CREATE TABLE demo_bbw_module_override (
 tenant_id TEXT NOT NULL,
 learner_id UUID NOT NULL,
 module_code VARCHAR(3) NOT NULL CHECK(module_code IN ('162','431','231','319','164','293','117','122','346','426','320','322','347','254','165','114','450','306','183','323','321','324','241','245','187','106','294','210','295','223','335')),
 semester SMALLINT NOT NULL CHECK(semester BETWEEN 1 AND 8),
 PRIMARY KEY(tenant_id,learner_id,module_code),
 FOREIGN KEY(tenant_id,learner_id) REFERENCES demo_bbw_plan(tenant_id,learner_id) ON DELETE CASCADE
);
ALTER TABLE demo_bbw_plan ENABLE ROW LEVEL SECURITY;
ALTER TABLE demo_bbw_plan FORCE ROW LEVEL SECURITY;
CREATE POLICY demo_bbw_plan_tenant ON demo_bbw_plan
 USING(tenant_id=current_setting('app.tenant_id',true)) WITH CHECK(tenant_id=current_setting('app.tenant_id',true));
ALTER TABLE demo_bbw_module_override ENABLE ROW LEVEL SECURITY;
ALTER TABLE demo_bbw_module_override FORCE ROW LEVEL SECURITY;
CREATE POLICY demo_bbw_override_tenant ON demo_bbw_module_override
 USING(tenant_id=current_setting('app.tenant_id',true)) WITH CHECK(tenant_id=current_setting('app.tenant_id',true));
SELECT set_config('app.tenant_id','demo',true);
-- Explicit, fictional sample assignments; never infer from real learner semesters.
INSERT INTO demo_bbw_plan(tenant_id,learner_id,cohort_id,revision) VALUES
 ('demo','00000000-0000-4000-8000-000000000001','bbw-app2026-v1',1),
 ('demo','00000000-0000-4000-8000-000000000002','bbw-app2026-v1',1),
 ('demo','00000000-0000-4000-8000-000000000003','bbw-app2024-v3',1),
 ('demo','00000000-0000-4000-8000-000000000004','bbw-app2024-v3',1);
