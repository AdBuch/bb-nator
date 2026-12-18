package ch.bbnator.demo;

import ch.bbnator.integration.PostgresTestConfiguration;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import java.util.List;
import java.util.concurrent.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties="bbnator.demo.acknowledged=true")
@AutoConfigureMockMvc
@ActiveProfiles("demo")
@Import(PostgresTestConfiguration.class)
class DemoMappingConcurrencyIntegrationTest {
    @Autowired MockMvc mvc;
    @Test void concurrentReplacementsWithUnchangedProjectDoNotMergeLinks() throws Exception {
        var created=mvc.perform(post("/api/v1/demo/tasks").contentType(MediaType.APPLICATION_JSON)
            .content("{\"learnerId\":\"00000000-0000-4000-8000-000000000003\",\"title\":\"Concurrent mapping\",\"learningGoal\":\"Testing\",\"projectKey\":\"MAILMARMOT\",\"goalCodes\":[]}"))
            .andExpect(status().isCreated()).andReturn();
        String id=JsonPath.read(created.getResponse().getContentAsString(),"$.id");
        var start=new CyclicBarrier(2);
        try(var pool=Executors.newFixedThreadPool(2)) {
            Future<?> first=pool.submit(()->{start.await(10,TimeUnit.SECONDS);replace(id,"[\"g1\",\"g5\"]");return null;});
            Future<?> second=pool.submit(()->{start.await(10,TimeUnit.SECONDS);replace(id,"[\"g5\",\"g6\"]");return null;});
            first.get(20,TimeUnit.SECONDS);second.get(20,TimeUnit.SECONDS);
        }
        var result=mvc.perform(get("/api/v1/demo/tasks")).andExpect(status().isOk()).andReturn();
        List<List<String>> mappings=JsonPath.read(result.getResponse().getContentAsString(),"$[?(@.id == '"+id+"')].goalCodes");
        assertThat(mappings).hasSize(1);
        assertThat(mappings.getFirst()).satisfiesAnyOf(
            codes->assertThat(codes).containsExactly("g1","g5"),
            codes->assertThat(codes).containsExactly("g5","g6"));
    }
    private void replace(String id,String codes) throws Exception{
        mvc.perform(patch("/api/v1/demo/tasks/"+id+"/mapping").contentType(MediaType.APPLICATION_JSON)
          .content("{\"projectKey\":\"MAILMARMOT\",\"goalCodes\":"+codes+"}")).andExpect(status().isOk());
    }
}
