package ch.bbnator.integration;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import javax.sql.DataSource;
import java.sql.DriverManager;
import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(properties="spring.flyway.placeholders.appdbpassword=test-only-app-pw-42")
@Import(PostgresTestConfiguration.class)
class DemoBbwPlanRlsIntegrationTest{
 @Autowired DataSource dataSource;
 @Test void runtimeRoleCannotReadOrChangeForeignPlans() throws Exception{
  String url;
  try(var owner=dataSource.getConnection()){url=owner.getMetaData().getURL();}
  try(var app=DriverManager.getConnection(url,"bbnator_app","test-only-app-pw-42")){
   app.setAutoCommit(false);
   try(var stmt=app.createStatement()){
    stmt.executeQuery("SELECT set_config('app.tenant_id','other',true)").close();
    for(String table:java.util.List.of("demo_bbw_plan","demo_bbw_module_override")){
     try(var rs=stmt.executeQuery("SELECT count(*) FROM "+table)){assertThat(rs.next()).isTrue();assertThat(rs.getInt(1)).isZero();}
    }
    assertThat(stmt.executeUpdate("UPDATE demo_bbw_plan SET revision=revision+1")).isZero();
    stmt.executeQuery("SELECT set_config('app.tenant_id','demo',true)").close();
    try(var rs=stmt.executeQuery("SELECT count(*) FROM demo_bbw_plan")){assertThat(rs.next()).isTrue();assertThat(rs.getInt(1)).isGreaterThanOrEqualTo(4);}
   }finally{app.rollback();}
  }
 }
}
