package ch.bbnator.learning.infrastructure;

import ch.bbnator.identity.application.SignedInUser;
import ch.bbnator.learning.application.LearningService;
import ch.bbnator.learning.application.LearningService.*;
import ch.bbnator.learning.domain.BivoReferenceIndex;
import ch.bbnator.pilot.application.PilotAccessService.Denied;
import ch.bbnator.pilot.application.PilotAccessService.Conflict;
import ch.bbnator.tenancy.infrastructure.TenantScope;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

public class LearningGateway implements LearningService.Repository {
 private final JdbcTemplate jdbc;
 public LearningGateway(JdbcTemplate jdbc){this.jdbc=jdbc;}
 private boolean role(SignedInUser a,UUID id,String... roles){
  for(String role:roles)if(Boolean.TRUE.equals(jdbc.queryForObject("""
   SELECT EXISTS(SELECT 1 FROM app_user u JOIN role_assignment r ON r.tenant_id=u.tenant_id AND r.user_id=u.id
   WHERE u.tenant_id=? AND u.id=? AND u.active AND r.role=?)
   """,Boolean.class,a.tenantId(),id,role)))return true;
  return false;
 }
 /** Serialize with account/assignment revocation; live roles and relation, never request-supplied actor. */
 private boolean access(SignedInUser a,UUID learner,boolean write){
  if(a==null||learner==null)throw new Denied();
  TenantScope.bind(jdbc,a.tenantId());
  if(write)jdbc.queryForObject("SELECT 1 FROM pg_advisory_xact_lock(hashtext(?))",Integer.class,"pilot:"+a.tenantId());
  if(!role(a,learner,"APPRENTICE"))throw new Denied();
  if(a.userId().equals(learner))return false;
  boolean mentor=role(a,a.userId(),"MENTOR","BB_LEAD")&&Boolean.TRUE.equals(jdbc.queryForObject("""
   SELECT EXISTS(SELECT 1 FROM mentor_assignment WHERE tenant_id=? AND mentor_id=? AND apprentice_id=?)
   """,Boolean.class,a.tenantId(),a.userId(),learner));
  if(!mentor)throw new Denied();
  return true;
 }
 private static final String ALLOWED="""
  WITH allowed AS (
   SELECT u.id,u.display_name,p.semester,u.id=? AS self
   FROM app_user u LEFT JOIN pilot_apprentice_profile p ON p.tenant_id=u.tenant_id AND p.user_id=u.id
   WHERE u.tenant_id=? AND u.active
    AND EXISTS(SELECT 1 FROM role_assignment r WHERE r.tenant_id=u.tenant_id AND r.user_id=u.id AND r.role='APPRENTICE')
    AND ((? AND u.id=?) OR (? AND EXISTS(SELECT 1 FROM mentor_assignment m
      WHERE m.tenant_id=u.tenant_id AND m.mentor_id=? AND m.apprentice_id=u.id)))
  )
  """;
 private Object[] overviewArgs(SignedInUser a,boolean self,boolean mentor,Object... rest){
  var params=new ArrayList<Object>(List.of(a.userId(),a.tenantId(),self,a.userId(),mentor,a.userId()));
  Collections.addAll(params,rest);return params.toArray();
 }
 @Override @Transactional(readOnly=true)
 public Overview overview(SignedInUser a,LocalDate day,int offset){
  if(a==null)throw new Denied();TenantScope.bind(jdbc,a.tenantId());
  boolean self=role(a,a.userId(),"APPRENTICE"),mentor=role(a,a.userId(),"MENTOR","BB_LEAD");
  if(!self&&!mentor)throw new Denied();
  var learners=jdbc.query(ALLOWED+"""
   SELECT l.id,l.display_name,l.semester,l.self,
     (SELECT count(*) FROM learning_task t WHERE t.tenant_id=? AND t.learner_id=l.id AND t.status IN ('ASSIGNED','IN_PROGRESS','BLOCKED','IN_REVIEW')),
     (SELECT count(*) FROM learning_task t WHERE t.tenant_id=? AND t.learner_id=l.id AND t.status='IN_REVIEW'),
     (SELECT count(*) FROM learning_task t WHERE t.tenant_id=? AND t.learner_id=l.id AND t.status='BLOCKED'),
     (SELECT count(*) FROM (
       SELECT r.code FROM learning_task_reference r JOIN learning_task t ON t.id=r.task_id AND t.tenant_id=r.tenant_id AND t.learner_id=r.learner_id
        WHERE r.tenant_id=? AND r.learner_id=l.id AND t.status<>'DRAFT'
       UNION
       SELECT g.reference_code FROM learning_task_goal link JOIN learning_goal g ON g.id=link.goal_id AND g.tenant_id=link.tenant_id AND g.learner_id=link.learner_id
        JOIN learning_task t ON t.id=link.task_id AND t.tenant_id=link.tenant_id AND t.learner_id=link.learner_id
        WHERE link.tenant_id=? AND link.learner_id=l.id AND t.status<>'DRAFT' AND g.reference_code IS NOT NULL
     ) refs),
     (SELECT COALESCE(sum(t.planned_minutes),0) FROM learning_task t WHERE t.tenant_id=? AND t.learner_id=l.id AND t.status IN ('ASSIGNED','IN_PROGRESS','BLOCKED','IN_REVIEW'))
   FROM allowed l ORDER BY l.display_name,l.id
   """,(r,n)->new LearnerSummary(r.getObject(1,UUID.class),r.getString(2),r.getObject(3,Integer.class),r.getBoolean(4),r.getInt(5),r.getInt(6),r.getInt(7),r.getInt(8),r.getLong(9)),overviewArgs(a,self,mentor,a.tenantId(),a.tenantId(),a.tenantId(),a.tenantId(),a.tenantId(),a.tenantId()));
  var next=taskPreviews(a,self,mentor,false);
  var reviews=taskPreviews(a,self,mentor,true);
  var zone=java.time.ZoneId.of("Europe/Zurich");
  var start=java.sql.Timestamp.from(day.atStartOfDay(zone).toInstant());
  var end=java.sql.Timestamp.from(day.plusDays(1).atStartOfDay(zone).toInstant());
  var events=jdbc.query(ALLOWED+"""
   SELECT * FROM (
    SELECT l.id AS learner_id,l.display_name AS learner_name,l.self,
      t.id AS task_id,COALESCE(t.title,g.title,'Lernplan') AS title,c.action,actor.display_name AS actor_name,c.happened_at AS occurred_at,c.id AS event_id
    FROM learning_change c JOIN allowed l ON l.id=c.learner_id
    JOIN app_user actor ON actor.id=c.actor_id AND actor.tenant_id=c.tenant_id
    LEFT JOIN learning_task t ON t.id=c.target_id AND t.learner_id=c.learner_id AND t.tenant_id=c.tenant_id
    LEFT JOIN learning_goal g ON g.id=c.target_id AND g.learner_id=c.learner_id AND g.tenant_id=c.tenant_id
    WHERE c.tenant_id=? AND c.happened_at>=? AND c.happened_at<?
     AND (NOT l.self OR (c.action NOT LIKE 'TASK_DRAFT%' AND (t.id IS NULL OR t.status<>'DRAFT')))
    UNION ALL
    SELECT l.id,l.display_name,l.self,t.id,COALESCE(t.title,'Plattform-Feedback'),'FEEDBACK_'||f.kind,actor.display_name,f.created_at,f.id
    FROM learning_feedback f JOIN allowed l ON l.id=f.learner_id
    JOIN app_user actor ON actor.id=f.author_id AND actor.tenant_id=f.tenant_id
    LEFT JOIN learning_task t ON t.id=f.task_id AND t.learner_id=f.learner_id AND t.tenant_id=f.tenant_id
    WHERE f.tenant_id=? AND f.created_at>=? AND f.created_at<?
     AND (NOT l.self OR t.id IS NULL OR t.status<>'DRAFT')
   ) events ORDER BY occurred_at DESC,event_id DESC LIMIT 101 OFFSET ?
   """,(r,n)->new Activity(r.getObject(1,UUID.class),r.getString(2),r.getBoolean(3),r.getObject(4,UUID.class),r.getString(5),r.getString(6),r.getString(7),r.getTimestamp(8).toInstant()),overviewArgs(a,self,mentor,a.tenantId(),start,end,a.tenantId(),start,end,offset));
  return new Overview(day,learners,next,reviews,events.stream().limit(100).toList(),events.size()>100);
 }
 private List<TaskPreview> taskPreviews(SignedInUser a,boolean self,boolean mentor,boolean review){
  return jdbc.query(ALLOWED+"""
   SELECT l.id,l.display_name,l.self,t.id,t.title,t.project_key,t.status,t.planned_minutes,t.due_date
   FROM learning_task t JOIN allowed l ON l.id=t.learner_id
   WHERE t.tenant_id=? AND ((? AND t.status='IN_REVIEW') OR (NOT ? AND t.status IN ('ASSIGNED','IN_PROGRESS','BLOCKED')))
   ORDER BY CASE t.status WHEN 'BLOCKED' THEN 0 WHEN 'IN_PROGRESS' THEN 1 ELSE 2 END,t.due_date NULLS LAST,t.id LIMIT 8
   """,(r,n)->new TaskPreview(r.getObject(1,UUID.class),r.getString(2),r.getBoolean(3),r.getObject(4,UUID.class),r.getString(5),r.getString(6),Status.valueOf(r.getString(7)),r.getInt(8),r.getObject(9,LocalDate.class)),overviewArgs(a,self,mentor,a.tenantId(),review,review));
 }
 private void mentor(SignedInUser a,UUID learner){if(!access(a,learner,true))throw new Denied();}
 private List<Goal> goals(SignedInUser a,UUID learner){
  return jdbc.query("SELECT id,perspective,title,reference_code,semester,due_date,state,revision FROM learning_goal WHERE tenant_id=? AND learner_id=? ORDER BY semester,id",LearningGateway::goal,a.tenantId(),learner);
 }
 private static Goal goal(ResultSet r,int n)throws SQLException{
  return new Goal(r.getObject(1,UUID.class),Perspective.valueOf(r.getString(2)),r.getString(3),r.getString(4),r.getInt(5),r.getObject(6,LocalDate.class),r.getString(7),r.getInt(8));
 }
 private Goal goal(SignedInUser a,UUID learner,UUID id){
  return goals(a,learner).stream().filter(x->x.id().equals(id)).findFirst().orElseThrow(Denied::new);
 }
 private Task taskRow(SignedInUser a,UUID learner,ResultSet r)throws SQLException{
  UUID id=r.getObject(1,UUID.class);
  var refs=jdbc.queryForList("SELECT code FROM learning_task_reference WHERE tenant_id=? AND learner_id=? AND task_id=? ORDER BY code",String.class,a.tenantId(),learner,id);
  var goals=jdbc.queryForList("SELECT goal_id FROM learning_task_goal WHERE tenant_id=? AND learner_id=? AND task_id=? ORDER BY goal_id",UUID.class,a.tenantId(),learner,id);
  return new Task(id,r.getString(2),r.getString(3),r.getString(4),r.getString(5),r.getInt(6),r.getInt(7),r.getObject(8,LocalDate.class),Status.valueOf(r.getString(9)),r.getInt(10),refs,goals);
 }
 private static final String TASK_SQL="SELECT id,title,purpose,criteria,project_key,planned_minutes,semester,due_date,status,revision FROM learning_task WHERE tenant_id=? AND learner_id=?";
 private Task task(SignedInUser a,UUID learner,UUID id,boolean mentor){
  return jdbc.query(TASK_SQL+" AND id=? AND (? OR status<>'DRAFT')",(r,n)->taskRow(a,learner,r),a.tenantId(),learner,id,mentor).stream().findFirst().orElseThrow(Denied::new);
 }
 private static Feedback feedbackRow(ResultSet r,int n)throws SQLException{
  return new Feedback(r.getObject(1,UUID.class),r.getObject(2,UUID.class),r.getObject(3,UUID.class),Kind.valueOf(r.getString(4)),r.getString(5),r.getTimestamp(6).toInstant());
 }
 private void change(SignedInUser a,UUID learner,UUID target,String action,int revision){
  jdbc.update("INSERT INTO learning_change(id,tenant_id,learner_id,actor_id,target_id,action,revision) VALUES(?,?,?,?,?,?,?)",UUID.randomUUID(),a.tenantId(),learner,a.userId(),target,action,revision);
 }
 @Override @Transactional(readOnly=true)
 public Workspace workspace(SignedInUser a,UUID learner){
  boolean mentor=access(a,learner,false);
  var versions=jdbc.query("SELECT version_key,source_url,source_sha256,retrieved_on FROM education_catalog.version ORDER BY version_key",(r,n)->new Version(r.getString(1),r.getString(2),r.getString(3).trim(),r.getObject(4,LocalDate.class)));
  String version=jdbc.queryForList("SELECT version_key FROM learning_plan_version WHERE tenant_id=? AND learner_id=?",String.class,a.tenantId(),learner).stream().findFirst().orElse(null);
  var performance=version==null?List.<Performance>of():jdbc.query("SELECT goal_id,competence,text,k_level,page FROM education_catalog.performance_goal WHERE version_key=? ORDER BY goal_id",(r,n)->new Performance(r.getString(1),r.getString(2),r.getString(3),r.getInt(4),r.getInt(5)),version);
  var tasks=jdbc.query(TASK_SQL+" AND (? OR status<>'DRAFT') ORDER BY semester,due_date NULLS LAST,id",(r,n)->taskRow(a,learner,r),a.tenantId(),learner,mentor);
  var feedback=jdbc.query("""
   SELECT f.id,f.task_id,f.author_id,f.kind,f.message,f.created_at FROM learning_feedback f
   WHERE f.tenant_id=? AND f.learner_id=? AND (? OR f.task_id IS NULL OR EXISTS(
    SELECT 1 FROM learning_task t WHERE t.id=f.task_id AND t.tenant_id=f.tenant_id AND t.learner_id=f.learner_id AND t.status<>'DRAFT'))
   ORDER BY f.created_at DESC,f.id DESC LIMIT 200
   """,LearningGateway::feedbackRow,a.tenantId(),learner,mentor);
  var changes=jdbc.query("""
   SELECT c.target_id,c.action,c.revision,c.happened_at FROM learning_change c
   WHERE c.tenant_id=? AND c.learner_id=? AND (? OR NOT c.action LIKE 'TASK_%' OR EXISTS(
    SELECT 1 FROM learning_task t WHERE t.id=c.target_id AND t.tenant_id=c.tenant_id AND t.learner_id=c.learner_id AND t.status<>'DRAFT'))
   ORDER BY c.happened_at DESC,c.id DESC LIMIT 200
   """,(r,n)->new Change(r.getObject(1,UUID.class),r.getString(2),r.getInt(3),r.getTimestamp(4).toInstant()),a.tenantId(),learner,mentor);
  return new Workspace(learner,mentor,version,versions,performance,BivoReferenceIndex.GOALS,goals(a,learner),tasks,feedback,changes);
 }
 @Override @Transactional
 public Goal createGoal(SignedInUser a,UUID learner,GoalDraft d){
  boolean mentor=access(a,learner,true);
  if(!mentor&&d.perspective()!=Perspective.APPRENTICE)throw new Denied();
  UUID id=UUID.randomUUID();
  jdbc.update("INSERT INTO learning_goal(id,tenant_id,learner_id,perspective,title,reference_code,semester,due_date,state) VALUES(?,?,?,?,?,?,?,?,?)",id,a.tenantId(),learner,d.perspective().name(),d.title(),d.referenceCode(),d.semester(),d.dueDate(),mentor&&d.perspective()!=Perspective.APPRENTICE?"PLANNED":"PROPOSED");
  change(a,learner,id,"GOAL_CREATED",0);
  return goal(a,learner,id);
 }
 @Override @Transactional
 public Goal editGoal(SignedInUser a,UUID learner,UUID id,GoalEdit d){
  boolean mentor=access(a,learner,true);Goal current=goal(a,learner,id);
  if(!mentor&&(current.perspective()!=Perspective.APPRENTICE||!current.state().equals("PROPOSED")||!Set.of("PROPOSED","ARCHIVED").contains(d.state())))throw new Denied();
  if(jdbc.update("UPDATE learning_goal SET title=?,reference_code=?,semester=?,due_date=?,state=?,revision=revision+1 WHERE tenant_id=? AND learner_id=? AND id=? AND revision=?",d.title(),d.referenceCode(),d.semester(),d.dueDate(),d.state(),a.tenantId(),learner,id,d.revision())!=1)throw new Conflict();
  change(a,learner,id,"GOAL_UPDATED",d.revision()+1);
  return goal(a,learner,id);
 }
 @Override @Transactional
 public void pin(SignedInUser a,UUID learner,String version){
  mentor(a,learner);
  if(!Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM education_catalog.version WHERE version_key=?)",Boolean.class,version)))throw new IllegalArgumentException();
  if(jdbc.update("INSERT INTO learning_plan_version(tenant_id,learner_id,version_key) VALUES(?,?,?) ON CONFLICT DO NOTHING",a.tenantId(),learner,version)!=1)throw new Conflict();
 }
 private void links(SignedInUser a,UUID learner,UUID id,TaskDraft d){
  for(UUID goal:d.goalIds())if(!Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM learning_goal WHERE id=? AND tenant_id=? AND learner_id=? AND state='PLANNED')",Boolean.class,goal,a.tenantId(),learner)))throw new IllegalArgumentException();
  jdbc.update("DELETE FROM learning_task_goal WHERE tenant_id=? AND learner_id=? AND task_id=?",a.tenantId(),learner,id);
  jdbc.update("DELETE FROM learning_task_reference WHERE tenant_id=? AND learner_id=? AND task_id=?",a.tenantId(),learner,id);
  for(String ref:d.referenceCodes())jdbc.update("INSERT INTO learning_task_reference(task_id,tenant_id,learner_id,code) VALUES(?,?,?,?)",id,a.tenantId(),learner,ref);
  for(UUID goal:d.goalIds())jdbc.update("INSERT INTO learning_task_goal(task_id,goal_id,tenant_id,learner_id) VALUES(?,?,?,?)",id,goal,a.tenantId(),learner);
 }
 @Override @Transactional
 public Task createTask(SignedInUser a,UUID learner,TaskDraft d){
  mentor(a,learner);UUID id=UUID.randomUUID();
  jdbc.update("INSERT INTO learning_task(id,tenant_id,learner_id,title,purpose,criteria,project_key,planned_minutes,semester,due_date,status) VALUES(?,?,?,?,?,?,?,?,?,?,?)",id,a.tenantId(),learner,d.title(),d.purpose(),d.criteria(),d.projectKey(),d.plannedMinutes(),d.semester(),d.dueDate(),d.assign()?"ASSIGNED":"DRAFT");
  links(a,learner,id,d);change(a,learner,id,d.assign()?"TASK_ASSIGNED":"TASK_DRAFT",0);return task(a,learner,id,true);
 }
 @Override @Transactional
 public Task editTask(SignedInUser a,UUID learner,UUID id,TaskDraft d,int revision){
  mentor(a,learner);Task current=task(a,learner,id,true);if(current.status()!=Status.DRAFT)throw new Denied();
  if(jdbc.update("UPDATE learning_task SET title=?,purpose=?,criteria=?,project_key=?,planned_minutes=?,semester=?,due_date=?,status=?,revision=revision+1,updated_at=clock_timestamp() WHERE id=? AND tenant_id=? AND learner_id=? AND revision=?",d.title(),d.purpose(),d.criteria(),d.projectKey(),d.plannedMinutes(),d.semester(),d.dueDate(),d.assign()?"ASSIGNED":"DRAFT",id,a.tenantId(),learner,revision)!=1)throw new Conflict();
  links(a,learner,id,d);change(a,learner,id,d.assign()?"TASK_ASSIGNED":"TASK_DRAFT",revision+1);return task(a,learner,id,true);
 }
 @Override @Transactional
 public Task changeTask(SignedInUser a,UUID learner,UUID id,Transition d){
  boolean mentor=access(a,learner,true);Task current=task(a,learner,id,mentor);
  if(!LearningService.transitionAllowed(mentor,current.status(),d.status()))throw new Denied();
  if(d.status()==Status.ASSIGNED){
   if(current.referenceCodes().isEmpty()&&current.goalIds().isEmpty())throw new IllegalArgumentException();
   if(Boolean.TRUE.equals(jdbc.queryForObject("""
    SELECT EXISTS(SELECT 1 FROM learning_task_goal link JOIN learning_goal g
      ON g.id=link.goal_id AND g.tenant_id=link.tenant_id AND g.learner_id=link.learner_id
      WHERE link.tenant_id=? AND link.learner_id=? AND link.task_id=? AND g.state<>'PLANNED')
    """,Boolean.class,a.tenantId(),learner,id)))throw new IllegalArgumentException();
  }
  if(mentor&&current.status()==Status.IN_REVIEW&&d.feedback()==null)throw new IllegalArgumentException();
  if(d.status()==Status.BLOCKED&&d.feedback()==null)throw new IllegalArgumentException();
  if(jdbc.update("UPDATE learning_task SET status=?,revision=revision+1,updated_at=clock_timestamp() WHERE id=? AND tenant_id=? AND learner_id=? AND revision=?",d.status().name(),id,a.tenantId(),learner,d.revision())!=1)throw new Conflict();
  if(d.feedback()!=null)insertFeedback(a,learner,new FeedbackDraft(id,mentor?Kind.REVIEW:d.status()==Status.BLOCKED?Kind.BLOCKER:Kind.QUESTION,d.feedback()));
  change(a,learner,id,"TASK_"+d.status().name(),d.revision()+1);
  return task(a,learner,id,mentor);
 }
 private Feedback insertFeedback(SignedInUser a,UUID learner,FeedbackDraft d){
  UUID id=UUID.randomUUID();
  return jdbc.queryForObject("INSERT INTO learning_feedback(id,tenant_id,learner_id,task_id,author_id,kind,message) VALUES(?,?,?,?,?,?,?) RETURNING id,task_id,author_id,kind,message,created_at",LearningGateway::feedbackRow,id,a.tenantId(),learner,d.taskId(),a.userId(),d.kind().name(),d.message());
 }
 @Override @Transactional(readOnly=true)
 public List<Feedback> feedbackPage(SignedInUser a,UUID learner,UUID taskId,boolean platform,int limit,int offset){
  boolean mentor=access(a,learner,false);
  if(taskId!=null)task(a,learner,taskId,mentor);
  return jdbc.query("""
   SELECT f.id,f.task_id,f.author_id,f.kind,f.message,f.created_at FROM learning_feedback f
   WHERE f.tenant_id=? AND f.learner_id=? AND (CAST(? AS UUID) IS NULL OR f.task_id=?)
    AND (NOT ? OR f.task_id IS NULL)
    AND (? OR f.task_id IS NULL OR EXISTS(
      SELECT 1 FROM learning_task t WHERE t.id=f.task_id AND t.tenant_id=f.tenant_id AND t.learner_id=f.learner_id AND t.status<>'DRAFT'))
   ORDER BY f.created_at DESC,f.id DESC LIMIT ? OFFSET ?
   """,LearningGateway::feedbackRow,a.tenantId(),learner,taskId,taskId,platform,mentor,limit,offset);
 }
 @Override @Transactional
 public Feedback feedback(SignedInUser a,UUID learner,FeedbackDraft d){
  boolean mentor=access(a,learner,true);
  if(d.taskId()!=null){Task task=task(a,learner,d.taskId(),mentor);if(task.status()==Status.DRAFT)throw new Denied();}
  if(d.kind()==Kind.REVIEW&&!mentor)throw new Denied();
  return insertFeedback(a,learner,d);
 }
}
