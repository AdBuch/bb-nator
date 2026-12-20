package ch.bbnator.demo;

import ch.bbnator.integration.PostgresTestConfiguration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.http.MediaType;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties="bbnator.demo.acknowledged=true")
@AutoConfigureMockMvc
@ActiveProfiles("demo")
@Import(PostgresTestConfiguration.class)
class DemoBbwPlanIntegrationTest {
 @Autowired MockMvc mvc;
 private static final String A="/api/v1/demo/learners/00000000-0000-4000-8000-000000000001/bbw-plan";
 private static final String B="/api/v1/demo/learners/00000000-0000-4000-8000-000000000003/bbw-plan";
 @Test void persistsExplicitPlanAndRejectsStaleUpdate() throws Exception {
  var response=mvc.perform(get(A)).andExpect(status().isOk()).andReturn();
  int rev=com.jayway.jsonpath.JsonPath.read(response.getResponse().getContentAsString(),"$.revision");
  String draft="""
    {"cohortId":"bbw-app2026-v1","revision":%d,"overrides":[{"moduleCode":"106","semester":3},{"moduleCode":"114","semester":2}]}
    """.formatted(rev);
  mvc.perform(patch(A).contentType(MediaType.APPLICATION_JSON).content(draft)).andExpect(status().isOk()).andExpect(jsonPath("$.revision").value(rev+1));
  mvc.perform(get(A)).andExpect(status().isOk()).andExpect(jsonPath("$.overrides.length()").value(2));
  mvc.perform(get(B)).andExpect(status().isOk()).andExpect(jsonPath("$.cohortId").value("bbw-app2024-v3")).andExpect(jsonPath("$.overrides.length()").value(0));
  mvc.perform(patch(A).contentType(MediaType.APPLICATION_JSON).content(draft)).andExpect(status().isConflict());
  mvc.perform(patch(A).contentType(MediaType.APPLICATION_JSON).content("""
    {"cohortId":"bbw-app2024-v3","revision":%d,"overrides":[]}
    """.formatted(rev+1))).andExpect(status().isOk()).andExpect(jsonPath("$.overrides.length()").value(0));
 }
 @Test void rejectsUnknownCohortModuleSemesterAndLearner() throws Exception{
  for(String json:java.util.List.of(
   "{\"cohortId\":\"unknown\",\"revision\":1,\"overrides\":[]}",
   "{\"cohortId\":\"bbw-app2026-v1\",\"revision\":1,\"overrides\":[{\"moduleCode\":\"999\",\"semester\":2}]}",
   "{\"cohortId\":\"bbw-app2026-v1\",\"revision\":1,\"overrides\":[{\"moduleCode\":\"106\",\"semester\":9}]}",
   "{\"cohortId\":\"bbw-app2026-v1\",\"revision\":1,\"overrides\":[{\"moduleCode\":\"106\",\"semester\":1},{\"moduleCode\":\"106\",\"semester\":2}]}")){
    mvc.perform(patch(A).contentType(MediaType.APPLICATION_JSON).content(json)).andExpect(status().isBadRequest());
  }
  mvc.perform(get("/api/v1/demo/learners/00000000-0000-4000-8000-000000000000/bbw-plan")).andExpect(status().isBadRequest());
 }
}
