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
class DemoPerspectiveIntegrationTest {
    @Autowired MockMvc mvc;
    private static final String A="/api/v1/demo/learners/00000000-0000-4000-8000-000000000001/perspectives";
    private static final String B="/api/v1/demo/learners/00000000-0000-4000-8000-000000000002/perspectives";
    @Test void scopeProposalAndOptimisticRevision() throws Exception{
        var create=mvc.perform(post(A).contentType(MediaType.APPLICATION_JSON)
            .content("""
                {"perspective":"APPRENTICE","title":"Fiktiver Vorschlag","referenceCode":"g5","state":"PLANNED"}
                """)).andExpect(status().isCreated()).andExpect(jsonPath("$.state").value("PROPOSED")).andReturn();
        String id=com.jayway.jsonpath.JsonPath.read(create.getResponse().getContentAsString(),"$.id");
        String update="""
            {"perspective":"APPRENTICE","title":"Fiktiver Vorschlag","referenceCode":"g5","state":"PLANNED","revision":0}
            """;
        mvc.perform(patch(B+"/"+id).contentType(MediaType.APPLICATION_JSON).content(update)).andExpect(status().isBadRequest());
        mvc.perform(get(B)).andExpect(status().isOk()).andExpect(jsonPath("$[?(@.id == '"+id+"')]").isEmpty());
        mvc.perform(patch(A+"/"+id).contentType(MediaType.APPLICATION_JSON).content(update))
            .andExpect(status().isOk()).andExpect(jsonPath("$.state").value("PLANNED")).andExpect(jsonPath("$.revision").value(1));
        mvc.perform(patch(A+"/"+id).contentType(MediaType.APPLICATION_JSON).content(update)).andExpect(status().isConflict());
        mvc.perform(get(A)).andExpect(status().isOk()).andExpect(jsonPath("$[?(@.id == '"+id+"')].state").value(org.hamcrest.Matchers.contains("PLANNED")));
    }
    @Test void rejectsInvalidReferencesAndUnknownLearner() throws Exception{
        mvc.perform(post(A).contentType(MediaType.APPLICATION_JSON).content("""
            {"perspective":"UEK","title":"Demo","referenceCode":"f1"}
            """)).andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/demo/learners/00000000-0000-4000-8000-000000000000/perspectives")).andExpect(status().isBadRequest());
    }
}
