package ch.bbnator.demo;

import ch.bbnator.integration.PostgresTestConfiguration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import org.springframework.http.MediaType;

@SpringBootTest(properties = "bbnator.demo.acknowledged=true")
@AutoConfigureMockMvc
@ActiveProfiles("demo")
@Import(PostgresTestConfiguration.class)
class DemoLearningIntegrationTest {
    @Autowired MockMvc mvc;

    @Test void seededLearnersAndTasksAreVisibleOnlyInDemoMode() throws Exception {
        mvc.perform(get("/api/v1/demo/learners"))
           .andExpect(status().isOk())
           .andExpect(jsonPath("$.length()").value(4));
        mvc.perform(get("/api/v1/demo/tasks"))
           .andExpect(status().isOk())
           .andExpect(jsonPath("$.length()").value(org.hamcrest.Matchers.greaterThanOrEqualTo(2)));
        mvc.perform(get("/api/v1/apprentices")).andExpect(status().isForbidden());
    }

    @Test void creatingAndReviewingDemoTaskPersists() throws Exception {
        var result = mvc.perform(post("/api/v1/demo/tasks")
                 .contentType(MediaType.APPLICATION_JSON)
                 .content("{\"learnerId\":\"00000000-0000-4000-8000-000000000001\",\"title\":\"JUnit Test\",\"learningGoal\":\"Testing\",\"plannedMinutes\":180}"))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.status").value("ASSIGNED"))
            .andExpect(jsonPath("$.plannedMinutes").value(180))
            .andReturn();
        String data = result.getResponse().getContentAsString();
        String id = com.jayway.jsonpath.JsonPath.read(data, "$.id");
        mvc.perform(patch("/api/v1/demo/tasks/" + id)
                 .contentType(MediaType.APPLICATION_JSON)
                 .content("{\"status\":\"DONE\",\"evidence\":\"VERIFIED\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.evidence").value("VERIFIED"))
            .andExpect(jsonPath("$.plannedMinutes").value(180));
    }

    @Test void plannedEffortCannotBeNegativeOrOutsideQuarterHours() throws Exception {
        for (int minutes : new int[]{-15, 0, 16, 2401}) {
            mvc.perform(post("/api/v1/demo/tasks").contentType(MediaType.APPLICATION_JSON)
                .content("{\"learnerId\":\"00000000-0000-4000-8000-000000000001\",\"title\":\"Demo\",\"learningGoal\":\"Testing\",\"plannedMinutes\":" + minutes + "}"))
                .andExpect(status().isBadRequest());
        }
    }

    @Test void educationPlanIsScopedAndMappingPersists() throws Exception {
        var result=mvc.perform(post("/api/v1/demo/tasks").contentType(MediaType.APPLICATION_JSON)
            .content("{\"learnerId\":\"00000000-0000-4000-8000-000000000002\",\"title\":\"AI demo\",\"learningGoal\":\"Review\",\"projectKey\":\"AI_LAB\",\"goalCodes\":[\"g5\",\"g5\"]}"))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.goalCodes.length()").value(1)).andReturn();
        String id=com.jayway.jsonpath.JsonPath.read(result.getResponse().getContentAsString(),"$.id");
        mvc.perform(patch("/api/v1/demo/tasks/"+id+"/mapping").contentType(MediaType.APPLICATION_JSON)
            .content("{\"projectKey\":\"AI_LAB\",\"goalCodes\":[\"g5\",\"g6\"]}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.goalCodes.length()").value(2));
        mvc.perform(patch("/api/v1/demo/tasks/"+id).contentType(MediaType.APPLICATION_JSON)
            .content("{\"status\":\"DONE\",\"evidence\":\"VERIFIED\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.goalCodes.length()").value(2));
        mvc.perform(get("/api/v1/demo/plan").param("learnerId","00000000-0000-4000-8000-000000000002").param("projectKey","AI_LAB"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.scope").value("SYNTHETIC_TASK_COVERAGE_ONLY"))
            .andExpect(jsonPath("$.coverage.length()").value(25))
            .andExpect(jsonPath("$.coverage[?(@.goal.code == 'g5')].done").value(org.hamcrest.Matchers.contains(1)))
            .andExpect(jsonPath("$.coverage[?(@.goal.code == 'g6')].verifiedTaskEvidence").value(org.hamcrest.Matchers.contains(1)));
        mvc.perform(get("/api/v1/demo/plan").param("learnerId","00000000-0000-4000-8000-000000000001").param("projectKey","AI_LAB"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.coverage[?(@.goal.code == 'g5')].done").value(org.hamcrest.Matchers.contains(0)));
        mvc.perform(patch("/api/v1/demo/tasks/"+id+"/mapping").contentType(MediaType.APPLICATION_JSON)
            .content("{\"projectKey\":\"AI_LAB\",\"goalCodes\":[\"f1\"]}")).andExpect(status().isBadRequest());
        mvc.perform(patch("/api/v1/demo/tasks/"+id+"/mapping").contentType(MediaType.APPLICATION_JSON)
            .content("{\"projectKey\":null,\"goalCodes\":[]}")).andExpect(status().isOk()).andExpect(jsonPath("$.goalCodes.length()").value(0));
    }

    @Test void projectTargetsAreIndependentOfLearnerTaskCoverage() throws Exception {
        mvc.perform(patch("/api/v1/demo/projects/OTHER/goals").contentType(MediaType.APPLICATION_JSON)
            .content("{\"goalCodes\":[\"a1\",\"h3\"]}")).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(2));
        mvc.perform(get("/api/v1/demo/plan").param("projectKey","OTHER").param("learnerId","00000000-0000-4000-8000-000000000002"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.projectGoalCodes.length()").value(2))
            .andExpect(jsonPath("$.coverage[?(@.goal.code == 'a1')].assigned").value(org.hamcrest.Matchers.contains(0)));
        mvc.perform(patch("/api/v1/demo/projects/OTHER/goals").contentType(MediaType.APPLICATION_JSON)
            .content("{\"goalCodes\":[\"f1\"]}")).andExpect(status().isBadRequest());
    }

    @Test void dailyOverviewRecordsWorkflowAndExplicitGameShares() throws Exception {
        String learner="00000000-0000-4000-8000-000000000004";
        String today=java.time.LocalDate.now(ch.bbnator.demo.domain.DemoActivity.ZONE).toString();
        var result=mvc.perform(post("/api/v1/demo/tasks").contentType(MediaType.APPLICATION_JSON)
            .content("{\"learnerId\":\""+learner+"\",\"title\":\"Timeline test\",\"learningGoal\":\"Testing\"}"))
            .andExpect(status().isCreated()).andReturn();
        String taskId=com.jayway.jsonpath.JsonPath.read(result.getResponse().getContentAsString(),"$.id");
        for(int i=0;i<2;i++)mvc.perform(patch("/api/v1/demo/tasks/"+taskId).contentType(MediaType.APPLICATION_JSON)
            .content("{\"status\":\"IN_PROGRESS\",\"evidence\":\"MISSING\"}")).andExpect(status().isOk());
        var body="{\"learnerId\":\""+learner+"\",\"game\":\"sql\",\"puzzleId\":8}";
        mvc.perform(post("/api/v1/demo/activity/game-share").contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isOk()).andExpect(jsonPath("$.created").value(true));
        mvc.perform(post("/api/v1/demo/activity/game-share").contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isOk()).andExpect(jsonPath("$.created").value(false));
        mvc.perform(get("/api/v1/demo/activity").param("day",today).param("learnerId",learner))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[?(@.title == 'Timeline test')].kind").value(org.hamcrest.Matchers.containsInAnyOrder("TASK_ASSIGNED","STATUS_CHANGED")))
            .andExpect(jsonPath("$[?(@.title == 'Daily Query #8')].origin").value(org.hamcrest.Matchers.contains("VOLUNTARY_SHARE")));
        mvc.perform(get("/api/v1/demo/activity").param("day",today).param("learnerId","00000000-0000-4000-8000-000000000001"))
            .andExpect(status().isOk()).andExpect(jsonPath("$[?(@.title == 'Timeline test')]").isEmpty());
        mvc.perform(post("/api/v1/demo/activity/game-share").contentType(MediaType.APPLICATION_JSON)
            .content("{\"learnerId\":\""+learner+"\",\"game\":\"sql\",\"puzzleId\":151}")).andExpect(status().isBadRequest());
        mvc.perform(post("/api/v1/demo/activity/game-share").contentType(MediaType.APPLICATION_JSON)
            .content("{\"learnerId\":\""+learner+"\",\"game\":\"prompt\",\"puzzleId\":12}")).andExpect(status().isOk());
        mvc.perform(get("/api/v1/demo/activity").param("day",today).param("learnerId",learner))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[?(@.title == 'Daily Prompt #12')].source").value(org.hamcrest.Matchers.contains("PROMPT_GAME")));
        mvc.perform(post("/api/v1/demo/activity/game-share").contentType(MediaType.APPLICATION_JSON)
            .content("{\"learnerId\":\""+learner+"\",\"game\":\"prompt\",\"puzzleId\":31}")).andExpect(status().isBadRequest());
        mvc.perform(post("/api/v1/demo/activity/game-share").contentType(MediaType.APPLICATION_JSON)
            .content("{\"learnerId\":\""+learner+"\",\"game\":\"chess\",\"puzzleId\":1}")).andExpect(status().isBadRequest());
    }

    @Test void invalidInputIsRejected() throws Exception {
        mvc.perform(post("/api/v1/demo/tasks").contentType(MediaType.APPLICATION_JSON)
            .content("{\"learnerId\":\"00000000-0000-4000-8000-000000000000\",\"title\":\"x\",\"learningGoal\":\"x\"}"))
            .andExpect(status().isBadRequest());
    }
}
