package ch.bbnator.demo;

import ch.bbnator.demo.domain.DemoActivity;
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
import java.time.LocalDate;
import java.util.concurrent.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.hamcrest.Matchers.*;

@SpringBootTest(properties="bbnator.demo.acknowledged=true")
@AutoConfigureMockMvc
@ActiveProfiles("demo")
@Import(PostgresTestConfiguration.class)
class DemoActivityConcurrencyIntegrationTest {
    @Autowired MockMvc mvc;
    private static final String LEARNER="00000000-0000-4000-8000-000000000003";
    @Test void unchangedMappingAndRepeatedParallelStatusProduceNoFalseEvents() throws Exception {
        var created=mvc.perform(post("/api/v1/demo/tasks").contentType(MediaType.APPLICATION_JSON)
            .content("{\"learnerId\":\""+LEARNER+"\",\"title\":\"Activity lock test\",\"learningGoal\":\"Testing\",\"projectKey\":\"MAILMARMOT\",\"goalCodes\":[\"g5\"]}"))
            .andExpect(status().isCreated()).andReturn();
        String id=JsonPath.read(created.getResponse().getContentAsString(),"$.id");
        String mapping="{\"projectKey\":\"MAILMARMOT\",\"goalCodes\":[\"g5\",\"g6\"]}";
        simultaneous(()->patchOk(id+"/mapping",mapping));
        patchOk(id+"/mapping",mapping);
        patchOk(id+"/mapping","{\"projectKey\":\"MAILMARMOT\",\"goalCodes\":[\"g6\",\"g5\",\"g5\"]}");
        simultaneous(()->patchOk(id,"{\"status\":\"DONE\",\"evidence\":\"VERIFIED\"}"));
        mvc.perform(get("/api/v1/demo/activity").param("day", LocalDate.now(DemoActivity.ZONE).toString()).param("learnerId",LEARNER))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[?(@.reference == '"+id+"')].kind").value(containsInAnyOrder("TASK_ASSIGNED","MAPPING_CHANGED","STATUS_CHANGED")));
    }
    private void patchOk(String path,String body) throws Exception{
        mvc.perform(patch("/api/v1/demo/tasks/"+path).contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isOk());
    }
    @FunctionalInterface interface Request {void run() throws Exception;}
    private void simultaneous(Request request) throws Exception{
        var start=new CyclicBarrier(2);
        try(var pool=Executors.newFixedThreadPool(2)){
            Callable<Void> call=()->{start.await(10,TimeUnit.SECONDS);request.run();return null;};
            var first=pool.submit(call);var second=pool.submit(call);
            first.get(20,TimeUnit.SECONDS);second.get(20,TimeUnit.SECONDS);
        }
    }
}
