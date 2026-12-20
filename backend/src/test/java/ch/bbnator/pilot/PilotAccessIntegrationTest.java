package ch.bbnator.pilot;

import ch.bbnator.identity.application.SignedInUser;
import ch.bbnator.identity.domain.Role;
import ch.bbnator.integration.PostgresTestConfiguration;
import ch.bbnator.pilot.application.PilotAccessService;
import ch.bbnator.privacy.domain.Protection;
import jakarta.servlet.http.Cookie;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.http.MediaType;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties={"bbnator.pilot.enabled=true","server.servlet.session.cookie.secure=true"})
@AutoConfigureMockMvc
@Import(PostgresTestConfiguration.class)
class PilotAccessIntegrationTest {
 @Autowired MockMvc mvc;
 @Autowired JdbcTemplate jdbc;
 private record Person(UUID id, MockHttpSession session){}
 private Person person(String tenant,String subject,Role role){
  jdbc.update("INSERT INTO tenant(id,name) VALUES(?,?) ON CONFLICT DO NOTHING",tenant,tenant);
  UUID id=UUID.randomUUID();
  jdbc.update("INSERT INTO app_user(id,tenant_id,ldap_subject,display_name,active) VALUES(?,?,?,?,true)",id,tenant,subject,subject);
  jdbc.update("INSERT INTO role_assignment(id,tenant_id,user_id,role) VALUES(?,?,?,?)",UUID.randomUUID(),tenant,id,role.name());
  var principal=new SignedInUser(id,tenant,subject,subject,Set.of(role));
  var ctx=SecurityContextHolder.createEmptyContext();
  ctx.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(principal,null,List.of(new SimpleGrantedAuthority("ROLE_"+role.name()))));
  var session=new MockHttpSession();
  session.setAttribute(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY,ctx);
  return new Person(id,session);
 }
 private MockHttpServletRequestBuilder write(MockHttpServletRequestBuilder req,Person p,String json)throws Exception{
  Cookie csrf=mvc.perform(get("/api/v1/session/csrf").session(p.session()).secure(true)).andExpect(status().isOk()).andReturn().getResponse().getCookie("XSRF-TOKEN");
  assertThat(csrf).isNotNull();
  return req.session(p.session()).secure(true).cookie(csrf).header("X-XSRF-TOKEN",csrf.getValue()).contentType(MediaType.APPLICATION_JSON).content(json);
 }
 private static String pair(Person mentor,Person learner){return "{\"mentorId\":\""+mentor.id()+"\",\"apprenticeId\":\""+learner.id()+"\"}";}
 @Test void pilotAccountsAndRoleBoundProfiles()throws Exception{
  Person admin=person("pilot-one","admin",Role.ADMIN), lead=person("pilot-one","lead",Role.BB_LEAD);
  Person mentor=person("pilot-one","mentor",Role.MENTOR), learner=person("pilot-one","learner",Role.APPRENTICE);
  Person other=person("pilot-one","other",Role.APPRENTICE), foreign=person("pilot-two","foreign",Role.APPRENTICE);
  Person mentorTwo=person("pilot-one","mentor-two",Role.MENTOR);
  Person auditor=person("pilot-one","auditor",Role.AUDITOR);
  String base="/api/v1/pilot";
  String newAccount="{\"subject\":\"dev-new\",\"displayName\":\"Fiktiv\",\"role\":\"APPRENTICE\"}";
  mvc.perform(get(base+"/accounts")).andExpect(status().isForbidden());
  mvc.perform(get(base+"/accounts").session(learner.session())).andExpect(status().isForbidden());
  mvc.perform(post(base+"/accounts").session(admin.session()).contentType(MediaType.APPLICATION_JSON).content(newAccount)).andExpect(status().isForbidden());
  mvc.perform(write(post(base+"/accounts"),admin,newAccount)).andExpect(status().isCreated()).andExpect(jsonPath("$.subject").value("dev-new"));
  mvc.perform(write(post(base+"/accounts"),admin,newAccount)).andExpect(status().isConflict());
  mvc.perform(write(post(base+"/accounts"),admin,newAccount.replace("APPRENTICE","ADMIN"))).andExpect(status().isBadRequest());
  mvc.perform(get(base+"/profiles").session(admin.session())).andExpect(status().isForbidden());
  mvc.perform(get(base+"/profiles").session(mentor.session())).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
  mvc.perform(write(post(base+"/assignments"),lead,pair(mentor,foreign))).andExpect(status().isForbidden());
  mvc.perform(write(post(base+"/assignments"),lead,pair(mentor,learner))).andExpect(status().isNoContent());
  mvc.perform(write(post(base+"/assignments"),lead,pair(mentorTwo,learner))).andExpect(status().isNoContent());
  mvc.perform(write(post(base+"/assignments/revoke"),lead,pair(mentorTwo,learner))).andExpect(status().isNoContent());
  mvc.perform(get(base+"/profiles").session(mentorTwo.session())).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
  mvc.perform(get(base+"/profiles").session(mentor.session())).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].id").value(learner.id().toString())).andExpect(jsonPath("$[0].editable").value(true));
  String change="{\"cohortId\":\"bbw-app2024-v3\",\"semester\":5,\"revision\":0}";
  mvc.perform(write(patch(base+"/profiles/"+other.id()),mentor,change)).andExpect(status().isForbidden());
  mvc.perform(write(patch(base+"/profiles/"+foreign.id()),mentor,change)).andExpect(status().isForbidden());
  mvc.perform(write(patch(base+"/profiles/"+learner.id()),learner,change)).andExpect(status().isForbidden());
  mvc.perform(write(patch(base+"/profiles/"+learner.id()),mentor,change.replace("\"bbw-app2024-v3\"","\"unknown\""))).andExpect(status().isBadRequest());
  mvc.perform(write(patch(base+"/profiles/"+learner.id()),mentor,change)).andExpect(status().isOk()).andExpect(jsonPath("$.revision").value(1));
  mvc.perform(write(patch(base+"/profiles/"+learner.id()),mentor,change)).andExpect(status().isConflict());
  mvc.perform(get(base+"/profiles").session(learner.session())).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].semester").value(5)).andExpect(jsonPath("$[0].editable").value(false));
  mvc.perform(write(post(base+"/accounts/"+other.id()+"/deactivate"),admin,"{}")).andExpect(status().isNoContent());
  // Repeated reads must not drown account changes or log the owner's own reads.
  for(int i=0;i<205;i++) {
   mvc.perform(get(base+"/profiles").session(mentor.session())).andExpect(status().isOk());
  }
  assertThat(jdbc.queryForObject("SELECT count(*) FROM pilot_access_event WHERE tenant_id=? AND actor_id=? AND target_id=? AND action='PROFILE_READ'",Integer.class,"pilot-one",mentor.id(),learner.id())).isEqualTo(1);
  assertThat(jdbc.queryForObject("SELECT count(*) FROM pilot_access_event WHERE tenant_id=? AND actor_id=? AND action='PROFILE_READ'",Integer.class,"pilot-one",learner.id())).isZero();
  mvc.perform(get(base+"/audit").session(admin.session())).andExpect(status().isForbidden());
  mvc.perform(get(base+"/audit").session(auditor.session()).param("action","ACCOUNT_DEACTIVATED"))
   .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].targetId").value(other.id().toString()));
  mvc.perform(get(base+"/audit").session(auditor.session()).param("action","UNKNOWN")).andExpect(status().isBadRequest());
  mvc.perform(get(base+"/audit").session(auditor.session()).param("limit","201")).andExpect(status().isBadRequest());
  mvc.perform(get(base+"/audit").session(auditor.session()).param("offset","-1")).andExpect(status().isBadRequest());
  var firstPage=mvc.perform(get(base+"/audit").session(auditor.session()).param("limit","1")).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1)).andReturn().getResponse().getContentAsString();
  var secondPage=mvc.perform(get(base+"/audit").session(auditor.session()).param("limit","1").param("offset","1")).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1)).andReturn().getResponse().getContentAsString();
  assertThat(firstPage).isNotEqualTo(secondPage);
  var audit=mvc.perform(get(base+"/audit").session(auditor.session())).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
  assertThat(audit).contains("PROFILE_UPDATED","ACCOUNT_CREATED","ACCOUNT_DEACTIVATED",mentor.id().toString(),mentorTwo.id().toString()).doesNotContain("dev-new","bbw-app2024-v3","displayName");
  assertThat(jdbc.queryForObject("SELECT count(DISTINCT mentor_id) FROM pilot_access_event WHERE tenant_id=? AND target_id=? AND action=?",Integer.class,"pilot-one",learner.id(),"ASSIGNMENT_CREATED")).isEqualTo(2);
  assertThat(jdbc.queryForObject("SELECT mentor_id FROM pilot_access_event WHERE tenant_id=? AND target_id=? AND action=?",UUID.class,"pilot-one",learner.id(),"ASSIGNMENT_REVOKED")).isEqualTo(mentorTwo.id());
  mvc.perform(write(post(base+"/assignments/revoke"),lead,pair(mentor,learner))).andExpect(status().isNoContent());
  mvc.perform(get(base+"/profiles").session(mentor.session())).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
  mvc.perform(write(patch(base+"/profiles/"+learner.id()),mentor,change)).andExpect(status().isForbidden());
  mvc.perform(write(post(base+"/accounts/"+learner.id()+"/deactivate"),admin,"{}")).andExpect(status().isNoContent());
  mvc.perform(get(base+"/profiles").session(learner.session())).andExpect(status().isForbidden());
  jdbc.update("INSERT INTO pilot_apprentice_profile(tenant_id,user_id,cohort_id,semester,revision) VALUES(?,?,?,?,1)","pilot-two",foreign.id(),"bbw-app2026-v1",1);
  jdbc.execute((org.springframework.jdbc.core.ConnectionCallback<Void>) connection -> {
   boolean autoCommit=connection.getAutoCommit();
   try {
    connection.setAutoCommit(false);
    try(var stmt=connection.createStatement()){
     stmt.execute("SET LOCAL ROLE bbnator_app");
     stmt.execute("SELECT set_config('app.tenant_id','pilot-one',true)");
     try(var rows=stmt.executeQuery("SELECT count(*) FROM pilot_apprentice_profile WHERE tenant_id='pilot-two'")){
      rows.next();assertThat(rows.getInt(1)).isZero();
     }
     try(var rows=stmt.executeQuery("SELECT count(*) FROM pilot_apprentice_profile WHERE tenant_id='pilot-one'")){
      rows.next();assertThat(rows.getInt(1)).isEqualTo(1);
     }
    }
   } finally {connection.rollback();connection.setAutoCommit(autoCommit);}
   return null;
  });
  assertThat(jdbc.queryForObject("SELECT has_table_privilege('bbnator_app','pilot_access_event','DELETE')",Boolean.class)).isFalse();
  assertThat(jdbc.queryForObject("SELECT has_table_privilege('bbnator_app','pilot_access_event','UPDATE')",Boolean.class)).isFalse();
 }
 @Test void learningJourneyAndFeedback()throws Exception{
  Person lead=person("learn-one","lead",Role.BB_LEAD), mentor=person("learn-one","mentor",Role.MENTOR);
  Person learner=person("learn-one","learner",Role.APPRENTICE), other=person("learn-one","other",Role.APPRENTICE);
  Person foreign=person("learn-two","foreign",Role.APPRENTICE), auditor=person("learn-one","auditor",Role.AUDITOR);
  var base="/api/v1/learning/"+learner.id();
  mvc.perform(get(base).session(mentor.session())).andExpect(status().isForbidden());
  mvc.perform(write(post("/api/v1/pilot/assignments"),lead,pair(mentor,learner))).andExpect(status().isNoContent());
  mvc.perform(get(base).session(mentor.session())).andExpect(status().isOk()).andExpect(jsonPath("$.references.length()").value(25));
  mvc.perform(get(base).session(other.session())).andExpect(status().isForbidden());
  mvc.perform(get("/api/v1/learning/"+foreign.id()).session(mentor.session())).andExpect(status().isForbidden());
  mvc.perform(get(base).session(auditor.session())).andExpect(status().isForbidden());
  String goal="{\"perspective\":\"COMPANY\",\"title\":\"SMTP-Tests\",\"referenceCode\":\"g6\",\"semester\":1}";
  mvc.perform(write(post(base+"/goals"),learner,goal)).andExpect(status().isForbidden());
  mvc.perform(write(post(base+"/goals"),learner,goal.replace("COMPANY","APPRENTICE"))).andExpect(status().isOk()).andExpect(jsonPath("$.state").value("PROPOSED"));
  mvc.perform(write(post(base+"/goals"),mentor,goal)).andExpect(status().isOk()).andExpect(jsonPath("$.state").value("PLANNED"));
  String draft="{\"title\":\"Test SMTP DATA\",\"purpose\":\"Testen lernen\",\"criteria\":\"Tests erklären\",\"projectKey\":\"MAILMARMOT\",\"plannedMinutes\":120,\"semester\":1,\"referenceCodes\":[\"g6\"],\"goalIds\":[],\"assign\":false}";
  mvc.perform(write(post(base+"/tasks"),learner,draft)).andExpect(status().isForbidden());
  mvc.perform(write(post(base+"/tasks"),mentor,draft.replace("[\"g6\"]","[]").replace("false","true"))).andExpect(status().isBadRequest());
  UUID plannedGoal=jdbc.queryForObject("SELECT id FROM learning_goal WHERE tenant_id=? AND learner_id=? AND state='PLANNED'",UUID.class,"learn-one",learner.id());
  String linkedDraft=draft.replace("\"goalIds\":[]","\"goalIds\":[\""+plannedGoal+"\"]");
  mvc.perform(write(post(base+"/tasks"),mentor,linkedDraft)).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("DRAFT"));
  mvc.perform(write(patch(base+"/goals/"+plannedGoal),mentor,"{\"title\":\"SMTP-Tests\",\"referenceCode\":\"g6\",\"semester\":1,\"state\":\"ARCHIVED\",\"revision\":0}")).andExpect(status().isOk());
  mvc.perform(get(base).session(learner.session())).andExpect(status().isOk()).andExpect(jsonPath("$.tasks.length()").value(0));
  UUID task=jdbc.queryForObject("SELECT id FROM learning_task WHERE tenant_id=? AND learner_id=?",UUID.class,"learn-one",learner.id());
  String t=base+"/tasks/"+task;
  mvc.perform(write(patch(t),learner,"{\"status\":\"IN_PROGRESS\",\"revision\":0}")).andExpect(status().isForbidden());
  mvc.perform(write(patch(t),mentor,"{\"status\":\"ASSIGNED\",\"revision\":0}")).andExpect(status().isBadRequest());
  mvc.perform(write(put(t),mentor,"{\"draft\":"+draft.replace("false","true")+",\"revision\":0}")).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("ASSIGNED"));
  mvc.perform(write(patch(t),learner,"{\"status\":\"DONE\",\"revision\":1}")).andExpect(status().isForbidden());
  mvc.perform(write(patch(t),learner,"{\"status\":\"IN_PROGRESS\",\"revision\":1}")).andExpect(status().isOk());
  mvc.perform(write(patch(t),learner,"{\"status\":\"BLOCKED\",\"revision\":2}")).andExpect(status().isBadRequest());
  mvc.perform(write(patch(t),learner,"{\"status\":\"BLOCKED\",\"revision\":2,\"feedback\":\"Testdaten fehlen\"}")).andExpect(status().isOk());
  mvc.perform(write(patch(t),learner,"{\"status\":\"IN_PROGRESS\",\"revision\":3}")).andExpect(status().isOk());
  mvc.perform(write(patch(t),learner,"{\"status\":\"IN_REVIEW\",\"revision\":4}")).andExpect(status().isOk());
  mvc.perform(write(patch(t),mentor,"{\"status\":\"DONE\",\"revision\":5}")).andExpect(status().isBadRequest());
  mvc.perform(write(patch(t),mentor,"{\"status\":\"DONE\",\"revision\":5,\"feedback\":\"Gut erklärt, Grenzfälle ergänzen\"}")).andExpect(status().isOk());
  mvc.perform(write(post(base+"/feedback"),learner,"{\"kind\":\"PLATFORM\",\"message\":\"Mehr Filter bitte\"}")).andExpect(status().isOk());
  mvc.perform(write(post(base+"/feedback"),other,"{\"kind\":\"PLATFORM\",\"message\":\"Fremdzugriff\"}")).andExpect(status().isForbidden());
  mvc.perform(get(base).session(learner.session())).andExpect(status().isOk()).andExpect(jsonPath("$.tasks[0].status").value("DONE")).andExpect(jsonPath("$.feedback.length()").value(3));
  // A high-volume platform feedback stream must not hide historical task reviews.
  for(int i=0;i<205;i++)jdbc.update("INSERT INTO learning_feedback(id,tenant_id,learner_id,author_id,kind,message) VALUES(?,?,?,?,?,?)",UUID.randomUUID(),"learn-one",learner.id(),learner.id(),"PLATFORM","Fiktiver Eintrag");
  mvc.perform(get(base+"/feedback").session(learner.session()).param("taskId",task.toString()))
   .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(2));
  mvc.perform(get(base+"/feedback").session(learner.session()).param("platform","true").param("limit","50").param("offset","200"))
   .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(6));
  mvc.perform(get(base+"/feedback").session(other.session())).andExpect(status().isForbidden());
  mvc.perform(write(post("/api/v1/pilot/assignments/revoke"),lead,pair(mentor,learner))).andExpect(status().isNoContent());
  mvc.perform(get(base).session(mentor.session())).andExpect(status().isForbidden());
 }
 @Test void overviewUsesLiveAssignmentsAndZurichDay()throws Exception{
  Person lead=person("overview-one","lead",Role.BB_LEAD),mentor=person("overview-one","mentor",Role.MENTOR);
  Person one=person("overview-one","one",Role.APPRENTICE),two=person("overview-one","two",Role.APPRENTICE);
  Person hidden=person("overview-one","hidden",Role.APPRENTICE),foreign=person("overview-two","foreign",Role.APPRENTICE);
  Person auditor=person("overview-one","auditor",Role.AUDITOR);
  String path="/api/v1/learning/overview",assign="/api/v1/pilot/assignments";
  mvc.perform(get(path).session(mentor.session())).andExpect(status().isOk()).andExpect(jsonPath("$.learners.length()").value(0));
  mvc.perform(get(path).session(auditor.session())).andExpect(status().isForbidden());
  mvc.perform(write(post(assign),lead,pair(mentor,one))).andExpect(status().isNoContent());
  mvc.perform(write(post(assign),lead,pair(mentor,two))).andExpect(status().isNoContent());
  String task="{\"title\":\"SMTP-Tests\",\"purpose\":\"Testen lernen\",\"criteria\":\"Tests erklären\",\"projectKey\":\"MAILMARMOT\",\"plannedMinutes\":120,\"semester\":1,\"referenceCodes\":[\"g6\"],\"goalIds\":[],\"assign\":true}";
  for(Person l:List.of(one,two))mvc.perform(write(post("/api/v1/learning/"+l.id()+"/tasks"),mentor,task)).andExpect(status().isOk());
  mvc.perform(write(post("/api/v1/learning/"+one.id()+"/tasks"),mentor,task.replace("true","false").replace("SMTP-Tests","Privater Entwurf"))).andExpect(status().isOk());
  UUID taskId=jdbc.queryForObject("SELECT id FROM learning_task WHERE tenant_id=? AND learner_id=? AND status='ASSIGNED'",UUID.class,"overview-one",one.id());
  // 25 October 2026 has 25 hours in Zurich. Events just outside the day are excluded.
  for(String instant:List.of("2026-10-24T21:59:59Z","2026-10-24T22:00:00Z","2026-10-25T22:59:59Z","2026-10-25T23:00:00Z")){
   jdbc.update("INSERT INTO learning_change(id,tenant_id,learner_id,actor_id,target_id,action,revision,happened_at) VALUES(?,?,?,?,?,?,?,?)",UUID.randomUUID(),"overview-one",one.id(),one.id(),taskId,"TASK_IN_PROGRESS",1,java.sql.Timestamp.from(java.time.Instant.parse(instant)));
  }
  var result=mvc.perform(get(path).session(mentor.session()).param("day","2026-10-25")).andExpect(status().isOk())
    .andExpect(jsonPath("$.learners.length()").value(2)).andExpect(jsonPath("$.nextTasks.length()").value(2))
    .andExpect(jsonPath("$.learners[0].mapped").value(1)).andExpect(jsonPath("$.learners[0].plannedMinutes").value(120))
    .andExpect(jsonPath("$.activity.length()").value(2)).andExpect(jsonPath("$.activity[0].actorName").value("one")).andReturn().getResponse().getContentAsString();
  assertThat(result).doesNotContain(hidden.id().toString(),foreign.id().toString(),"Privater Entwurf");
  mvc.perform(get(path).session(one.session()).param("day","2026-10-25")).andExpect(status().isOk())
    .andExpect(jsonPath("$.learners.length()").value(1)).andExpect(jsonPath("$.learners[0].self").value(true)).andExpect(jsonPath("$.nextTasks.length()").value(1));
  mvc.perform(get(path).session(hidden.session()).param("day","2026-10-25")).andExpect(status().isOk()).andExpect(jsonPath("$.activity.length()").value(0));
  mvc.perform(write(post(assign+"/revoke"),lead,pair(mentor,one))).andExpect(status().isNoContent());
  mvc.perform(get(path).session(mentor.session()).param("day","2026-10-25")).andExpect(status().isOk()).andExpect(jsonPath("$.learners.length()").value(1)).andExpect(jsonPath("$.activity.length()").value(0));
 }
 @Test void pilotDataRecordsHaveProtectionClass(){
  Arrays.stream(PilotAccessService.class.getDeclaredClasses())
   .filter(type -> type.isRecord() && PilotAccessService.PersonalRecord.class.isAssignableFrom(type))
   .forEach(type -> assertThat(type.isAnnotationPresent(Protection.class)).as(type.getName()).isTrue());
 }
}
