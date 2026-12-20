package ch.bbnator.integration;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;

import static org.assertj.core.api.Assertions.assertThat;

/** The afterMigrate callback must enable login for bbnator_app with exactly APP_DB_PASSWORD. */
@SpringBootTest(properties = "spring.flyway.placeholders.appdbpassword=test-only-app-pw-42")
@Import(PostgresTestConfiguration.class)
class RuntimeRoleIntegrationTest {
    @Autowired
    private DataSource dataSource;
    @Autowired
    private JdbcTemplate jdbc;

    @Test
    void applicationRoleLogsInWithConfiguredPasswordAndIsRlsBound() throws Exception {
        String url;
        try (Connection owner = dataSource.getConnection()) {
            url = owner.getMetaData().getURL();
        }
        try (Connection app = DriverManager.getConnection(url, "bbnator_app", "test-only-app-pw-42");
             ResultSet rs = app.createStatement().executeQuery(
                     "SELECT current_user, rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user")) {
            assertThat(rs.next()).isTrue();
            assertThat(rs.getString(1)).isEqualTo("bbnator_app");
            assertThat(rs.getBoolean(2)).isFalse();
            assertThat(rs.getBoolean(3)).isFalse();
        }
    }

    @Test
    void demoGoalMappingsAreTenantScopedForRuntimeRole() throws Exception {
        String url;
        try (Connection owner = dataSource.getConnection()) { url=owner.getMetaData().getURL(); }
        try (Connection app=DriverManager.getConnection(url,"bbnator_app","test-only-app-pw-42")) {
            app.setAutoCommit(false);
            try (var stmt=app.createStatement()) {
                try (var rs=stmt.executeQuery("SELECT count(*) FROM demo_task_goal")) {
                    assertThat(rs.next()).isTrue(); assertThat(rs.getInt(1)).isZero();
                }
                stmt.executeQuery("SELECT set_config('app.tenant_id','other',true)").close();
                try (var rs=stmt.executeQuery("SELECT count(*) FROM demo_task_goal")) {
                    assertThat(rs.next()).isTrue(); assertThat(rs.getInt(1)).isZero();
                }
                stmt.executeQuery("SELECT set_config('app.tenant_id','demo',true)").close();
                try (var rs=stmt.executeQuery("SELECT count(*) FROM demo_task_goal")) {
                    assertThat(rs.next()).isTrue(); assertThat(rs.getInt(1)).isGreaterThanOrEqualTo(3);
                }
            } finally { app.rollback(); }
        }
    }

    @Test
    void activityEventsRequireTenantScope() throws Exception {
      String url;
      try(Connection owner=dataSource.getConnection()){url=owner.getMetaData().getURL();}
      try(Connection app=DriverManager.getConnection(url,"bbnator_app","test-only-app-pw-42")){
        app.setAutoCommit(false);
        try(var stmt=app.createStatement()){
          try(var rs=stmt.executeQuery("SELECT count(*) FROM demo_activity_event")){assertThat(rs.next()).isTrue();assertThat(rs.getInt(1)).isZero();}
          stmt.executeQuery("SELECT set_config('app.tenant_id','other',true)").close();
          try(var rs=stmt.executeQuery("SELECT count(*) FROM demo_activity_event")){assertThat(rs.next()).isTrue();assertThat(rs.getInt(1)).isZero();}
          stmt.executeQuery("SELECT set_config('app.tenant_id','demo',true)").close();
          try(var rs=stmt.executeQuery("SELECT count(*) FROM demo_activity_event")){assertThat(rs.next()).isTrue();assertThat(rs.getInt(1)).isGreaterThanOrEqualTo(3);}
        } finally {app.rollback();}
      }
    }

    @Test
    void officialCatalogueIsReadOnlyForRuntimeRole() {
        for (String relation : java.util.List.of("education_catalog.version", "education_catalog.performance_goal")) {
            assertThat(jdbc.queryForObject("SELECT has_table_privilege('bbnator_app', ?, 'SELECT')", Boolean.class, relation)).isTrue();
            for (String privilege : java.util.List.of("INSERT", "UPDATE", "DELETE", "TRUNCATE")) {
                assertThat(jdbc.queryForObject("SELECT has_table_privilege('bbnator_app', ?, ?)", Boolean.class, relation, privilege)).isFalse();
            }
        }
        assertThat(jdbc.queryForObject("SELECT has_schema_privilege('bbnator_app', 'education_catalog', 'CREATE')", Boolean.class)).isFalse();
    }

    @Test
    void applicationRoleCannotTouchMigrationHistory() {
        Boolean canRead = jdbc.queryForObject(
                "SELECT has_table_privilege('bbnator_app', 'flyway_schema_history', 'SELECT')", Boolean.class);
        assertThat(canRead).isFalse();
    }
}
