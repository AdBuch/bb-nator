-- Global catalogue: no personal/tenant records. A separate schema deliberately
-- stays outside afterMigrate's broad grants on public demo/tenant tables.
CREATE SCHEMA education_catalog;
REVOKE ALL ON SCHEMA education_catalog FROM PUBLIC;
GRANT USAGE ON SCHEMA education_catalog TO bbnator_app;

CREATE TABLE education_catalog.version (
    version_key VARCHAR(80) PRIMARY KEY,
    source_url TEXT NOT NULL,
    source_sha256 CHAR(64) NOT NULL CHECK (source_sha256 ~ '^[0-9a-f]{64}$'),
    content_sha256 CHAR(64) NOT NULL CHECK (content_sha256 ~ '^[0-9a-f]{64}$'),
    retrieved_on DATE NOT NULL,
    imported_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    goals JSONB NOT NULL CHECK (jsonb_typeof(goals)='array' AND jsonb_array_length(goals)>0)
);

CREATE VIEW education_catalog.performance_goal AS
    SELECT v.version_key, g.id AS goal_id, g.competence, g.text, g.k_level, g.page,
           g.school_modules, g.uek_modules
    FROM education_catalog.version v
    CROSS JOIN LATERAL jsonb_to_recordset(v.goals) AS g(
        id TEXT, competence TEXT, text TEXT, k_level INTEGER, page INTEGER,
        school_modules JSONB, uek_modules JSONB);

REVOKE ALL ON ALL TABLES IN SCHEMA education_catalog FROM PUBLIC, bbnator_app;
GRANT SELECT ON ALL TABLES IN SCHEMA education_catalog TO bbnator_app;
