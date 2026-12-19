package ch.bbnator.demo.infrastructure;

import ch.bbnator.demo.application.DemoPerspectiveService;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Repository
@Profile("demo")
public class DemoPerspectiveGateway implements DemoPerspectiveService.Repository {
    private static final String TENANT="demo";
    private static final String COLUMNS="id,learner_id,perspective,title,reference_code,target_date,state,revision";
    private static final RowMapper<DemoPerspectiveService.Goal> MAPPER=(r,n)->new DemoPerspectiveService.Goal(
        r.getObject("id",UUID.class),r.getObject("learner_id",UUID.class),r.getString("perspective"),
        r.getString("title"),r.getString("reference_code"),r.getObject("target_date",LocalDate.class),
        r.getString("state"),r.getInt("revision"));
    private final JdbcTemplate jdbc;
    public DemoPerspectiveGateway(JdbcTemplate jdbc){this.jdbc=jdbc;}
    private void scope(UUID learner){
        jdbc.queryForObject("SELECT set_config('app.tenant_id', ?, true)",String.class,TENANT);
        if(!Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM demo_learner WHERE id=? AND tenant_id=?)",Boolean.class,learner,TENANT)))
            throw new IllegalArgumentException("Unknown demo learner");
    }
    @Override @Transactional(readOnly=true)
    public List<DemoPerspectiveService.Goal> list(UUID learner){
        scope(learner);
        return jdbc.query("SELECT "+COLUMNS+" FROM demo_plan_goal WHERE tenant_id=? AND learner_id=? ORDER BY perspective,target_date NULLS LAST,title,id",MAPPER,TENANT,learner);
    }
    @Override @Transactional
    public DemoPerspectiveService.Goal create(UUID learner,DemoPerspectiveService.Draft draft){
        scope(learner);
        return jdbc.queryForObject("""
            INSERT INTO demo_plan_goal(id,tenant_id,learner_id,perspective,title,reference_code,target_date,state)
            VALUES(?,?,?,?,?,?,?,?) RETURNING
            """+COLUMNS,MAPPER,UUID.randomUUID(),TENANT,learner,draft.perspective(),draft.title(),draft.referenceCode(),draft.targetDate(),draft.state());
    }
    @Override @Transactional
    public DemoPerspectiveService.Goal update(UUID learner,UUID id,DemoPerspectiveService.Draft draft){
        scope(learner);
        var rows=jdbc.query("""
            UPDATE demo_plan_goal SET title=?,reference_code=?,target_date=?,state=?,revision=revision+1
            WHERE tenant_id=? AND learner_id=? AND id=? AND perspective=? AND revision=? RETURNING
            """+COLUMNS,MAPPER,draft.title(),draft.referenceCode(),draft.targetDate(),draft.state(),TENANT,learner,id,draft.perspective(),draft.revision());
        if(rows.isEmpty()){
            if(Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM demo_plan_goal WHERE tenant_id=? AND learner_id=? AND id=? AND perspective=?)",Boolean.class,TENANT,learner,id,draft.perspective())))
                throw new DemoPerspectiveService.StaleGoal();
            throw new IllegalArgumentException("Unknown goal for learner and perspective");
        }
        return rows.getFirst();
    }
}
