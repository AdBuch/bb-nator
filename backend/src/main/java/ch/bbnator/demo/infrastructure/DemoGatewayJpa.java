package ch.bbnator.demo.infrastructure;

import ch.bbnator.demo.application.DemoLearningService;
import ch.bbnator.demo.domain.DemoActivity;
import jakarta.persistence.EntityManager;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

/** Spring Data repository adapter scoped to one fictional demo tenant. */
@Repository
@Profile("demo")
public class DemoGatewayJpa implements DemoLearningService.Repository {
    private static final String TENANT = "demo";
    private final EntityManager entityManager;
    private final DemoLearnerRepository learners;
    private final DemoTaskRepository tasks;

    public DemoGatewayJpa(EntityManager entityManager, DemoLearnerRepository learners, DemoTaskRepository tasks) {
        this.entityManager = entityManager;
        this.learners = learners;
        this.tasks = tasks;
    }
    private void setTenant() {
        entityManager.createNativeQuery("SELECT set_config('app.tenant_id', :tenant, true)")
            .setParameter("tenant", TENANT).getSingleResult();
    }
    private void event(UUID learnerId,String source,String kind,String title,String detail,String origin,String reference) {
        entityManager.createNativeQuery("""
            INSERT INTO demo_activity_event(id,tenant_id,learner_id,source,kind,title,detail,origin,reference)
            VALUES(:id,:tenant,:learner,:source,:kind,:title,:detail,:origin,:reference)
            """).setParameter("id",UUID.randomUUID()).setParameter("tenant",TENANT).setParameter("learner",learnerId)
            .setParameter("source",source).setParameter("kind",kind).setParameter("title",title)
            .setParameter("detail",detail).setParameter("origin",origin).setParameter("reference",reference).executeUpdate();
    }
    @Override @Transactional(readOnly=true)
    public List<DemoActivity.Event> activity(UUID learnerId,DemoActivity.Window window) {
        setTenant();
        // No event text from external systems, no client-side duration inference.
        String sql="""
            SELECT id,learner_id,to_char(occurred_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
                source,kind,title,detail,origin,reference
            FROM demo_activity_event WHERE tenant_id=:tenant AND occurred_at>=:from AND occurred_at<:until
            """;
        var query=entityManager.createNativeQuery(sql+(learnerId==null?"":" AND learner_id=:learner")+" ORDER BY occurred_at DESC,id DESC")
            .setParameter("tenant",TENANT).setParameter("from",window.from()).setParameter("until",window.until());
        if(learnerId!=null)query.setParameter("learner",learnerId);
        List<?> rows=query.getResultList();
        return rows.stream().map(Object[].class::cast).map(row->new DemoActivity.Event(
            (UUID)row[0],(UUID)row[1],(String)row[2],(String)row[3],(String)row[4],(String)row[5],(String)row[6],(String)row[7],(String)row[8])).toList();
    }
    @Override @Transactional
    public boolean shareGame(DemoActivity.GameShare share) {
        setTenant();
        if(!learners.existsById(share.learnerId()))throw new IllegalArgumentException("Unknown demo learner");
        String source="git".equals(share.game())?"GIT_GAME":"SQL_GAME";
        String title="git".equals(share.game())?"Daily Rebase":"Daily Query";
        int inserted=entityManager.createNativeQuery("""
            INSERT INTO demo_activity_event(id,tenant_id,learner_id,source,kind,title,detail,origin,reference)
            VALUES(:id,:tenant,:learner,:source,'GAME_SHARED',:title,'Freiwillig geteiltes Browser-Ergebnis','VOLUNTARY_SHARE',:reference)
            ON CONFLICT DO NOTHING
            """).setParameter("id",UUID.randomUUID()).setParameter("tenant",TENANT).setParameter("learner",share.learnerId())
            .setParameter("source",source).setParameter("title",title+" #"+share.puzzleId())
            .setParameter("reference",Integer.toString(share.puzzleId())).executeUpdate();
        return inserted>0;
    }
    private DemoLearningService.Task toTask(DemoTaskEntity t) {
        List<?> codes = entityManager.createNativeQuery("SELECT goal_code FROM demo_task_goal WHERE task_id = :id AND tenant_id = :tenant ORDER BY goal_code")
            .setParameter("id",t.id).setParameter("tenant",TENANT).getResultList();
        return new DemoLearningService.Task(t.id,t.learnerId,t.title,t.learningGoal,t.status,t.evidence,t.plannedMinutes,
            t.projectKey,codes.stream().map(String.class::cast).toList());
    }
    private void replaceLinks(UUID taskId,List<String> codes) {
        entityManager.createNativeQuery("DELETE FROM demo_task_goal WHERE task_id = :id AND tenant_id = :tenant")
            .setParameter("id",taskId).setParameter("tenant",TENANT).executeUpdate();
        for (String code : codes) {
            entityManager.createNativeQuery("INSERT INTO demo_task_goal(task_id, tenant_id, goal_code) VALUES (:id,:tenant,:code)")
                .setParameter("id",taskId).setParameter("tenant",TENANT).setParameter("code",code).executeUpdate();
        }
    }
    @Override @Transactional(readOnly=true)
    public List<String> projectGoalCodes(String projectKey) {
        setTenant();
        List<?> rows=entityManager.createNativeQuery("SELECT goal_code FROM demo_project_goal WHERE tenant_id=:tenant AND project_key=:project ORDER BY goal_code")
            .setParameter("tenant",TENANT).setParameter("project",projectKey).getResultList();
        return rows.stream().map(String.class::cast).toList();
    }
    @Override @Transactional
    public List<String> replaceProjectGoals(String projectKey,List<String> codes) {
        setTenant();
        // Serialize edits to the same demo project, even if it has no previous links.
        entityManager.createNativeQuery("SELECT 1 FROM pg_advisory_xact_lock(hashtext(:key))")
            .setParameter("key",TENANT+":"+projectKey).getSingleResult();
        entityManager.createNativeQuery("DELETE FROM demo_project_goal WHERE tenant_id=:tenant AND project_key=:project")
            .setParameter("tenant",TENANT).setParameter("project",projectKey).executeUpdate();
        for(String code:codes) entityManager.createNativeQuery("INSERT INTO demo_project_goal(tenant_id,project_key,goal_code) VALUES (:tenant,:project,:code)")
            .setParameter("tenant",TENANT).setParameter("project",projectKey).setParameter("code",code).executeUpdate();
        return projectGoalCodes(projectKey);
    }
    @Override @Transactional(readOnly=true)
    public List<DemoLearningService.Learner> learners() {
        setTenant();
        return learners.findAll().stream()
            .map(l -> new DemoLearningService.Learner(l.id,l.displayName,l.semester)).toList();
    }
    @Override @Transactional(readOnly=true)
    public List<DemoLearningService.Task> tasks() {
        setTenant();
        return tasks.findAll().stream().map(this::toTask).toList();
    }
    @Override @Transactional
    public DemoLearningService.Task create(DemoLearningService.CreateTask input) {
        setTenant();
        if (!learners.existsById(input.learnerId()))
            throw new IllegalArgumentException("Unknown demo learner");
        DemoTaskEntity t = new DemoTaskEntity();
        t.id = UUID.randomUUID();
        t.tenantId = TENANT;
        t.learnerId = input.learnerId();
        t.title = input.title();
        t.learningGoal = input.learningGoal();
        t.status = "ASSIGNED";
        t.evidence = "MISSING";
        t.plannedMinutes = input.plannedMinutes();
        t.projectKey = input.projectKey();
        DemoTaskEntity saved = tasks.saveAndFlush(t);
        replaceLinks(saved.id,input.goalCodes());
        event(saved.learnerId,"BBNATOR","TASK_ASSIGNED",saved.title,"Aufgabe zugewiesen","DEMO_WORKFLOW",saved.id.toString());
        return toTask(saved);
    }
    @Override @Transactional
    public DemoLearningService.Task map(UUID id, DemoLearningService.Mapping mapping) {
        setTenant();
        DemoTaskEntity task = tasks.findByIdForUpdate(id,TENANT).orElseThrow(() -> new IllegalArgumentException("Unknown demo task"));
        DemoLearningService.Task previous = toTask(task);
        if (Objects.equals(previous.projectKey(),mapping.projectKey()) && previous.goalCodes().equals(mapping.goalCodes()))
            return previous;
        task.projectKey = mapping.projectKey();
        tasks.saveAndFlush(task);
        replaceLinks(task.id,mapping.goalCodes());
        event(task.learnerId,"BBNATOR","MAPPING_CHANGED",task.title,"Projekt- oder Zielzuordnung geändert","DEMO_WORKFLOW",task.id.toString());
        return toTask(task);
    }
    @Override @Transactional
    public DemoLearningService.Task change(UUID id, DemoLearningService.UpdateTask update) {
        setTenant();
        DemoTaskEntity task = tasks.findByIdForUpdate(id,TENANT).orElseThrow(() -> new IllegalArgumentException("Unknown demo task"));
        String previous=task.status, previousEvidence=task.evidence;
        task.status = update.status();
        task.evidence = update.evidence();
        DemoTaskEntity saved=tasks.save(task);
        if(!previous.equals(task.status)||!previousEvidence.equals(task.evidence))
            event(task.learnerId,"BBNATOR","STATUS_CHANGED",task.title,previous+" → "+task.status+"; Nachweis: "+previousEvidence+" → "+task.evidence,"DEMO_WORKFLOW",task.id.toString());
        return toTask(saved);
    }
}
