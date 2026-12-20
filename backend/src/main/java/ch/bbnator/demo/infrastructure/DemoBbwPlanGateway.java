package ch.bbnator.demo.infrastructure;

import ch.bbnator.demo.application.DemoBbwPlanService;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.UUID;

@Repository
@Profile("demo")
public class DemoBbwPlanGateway implements DemoBbwPlanService.Repository {
    private static final String TENANT="demo";
    private final JdbcTemplate jdbc;
    public DemoBbwPlanGateway(JdbcTemplate jdbc){this.jdbc=jdbc;}
    private void scope(UUID learner){
        jdbc.queryForObject("SELECT set_config('app.tenant_id', ?, true)",String.class,TENANT);
        if(!Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM demo_learner WHERE tenant_id=? AND id=?)",Boolean.class,TENANT,learner)))
            throw new IllegalArgumentException("Unknown demo learner");
    }
    private DemoBbwPlanService.Plan load(UUID learner){
        // One statement: read parent revision and overrides from the same MVCC snapshot.
        return jdbc.query("""
          SELECT p.cohort_id,p.revision,o.module_code,o.semester
          FROM demo_bbw_plan p LEFT JOIN demo_bbw_module_override o
            ON o.tenant_id=p.tenant_id AND o.learner_id=p.learner_id
          WHERE p.tenant_id=? AND p.learner_id=? ORDER BY o.module_code
          """,rs->{
            if(!rs.next())return new DemoBbwPlanService.Plan(null,0,List.of());
            String cohort=rs.getString(1); int revision=rs.getInt(2);
            var rows=new java.util.ArrayList<DemoBbwPlanService.Override>();
            do{String code=rs.getString(3);if(code!=null)rows.add(new DemoBbwPlanService.Override(code,rs.getInt(4)));}while(rs.next());
            return new DemoBbwPlanService.Plan(cohort,revision,List.copyOf(rows));
        },TENANT,learner);
    }
    @Override @Transactional(readOnly=true)
    public DemoBbwPlanService.Plan get(UUID learner){scope(learner);return load(learner);}
    @Override @Transactional
    public DemoBbwPlanService.Plan replace(UUID learner,DemoBbwPlanService.Draft draft){
        scope(learner);
        int affected;
        if(draft.revision()==0){
            affected=jdbc.update("INSERT INTO demo_bbw_plan(tenant_id,learner_id,cohort_id,revision) VALUES(?,?,?,1) ON CONFLICT DO NOTHING",TENANT,learner,draft.cohortId());
        }else{
            affected=jdbc.update("UPDATE demo_bbw_plan SET cohort_id=?,revision=revision+1 WHERE tenant_id=? AND learner_id=? AND revision=?",draft.cohortId(),TENANT,learner,draft.revision());
        }
        if(affected!=1)throw new DemoBbwPlanService.StalePlan();
        jdbc.update("DELETE FROM demo_bbw_module_override WHERE tenant_id=? AND learner_id=?",TENANT,learner);
        for(var row:draft.overrides())jdbc.update("INSERT INTO demo_bbw_module_override(tenant_id,learner_id,module_code,semester) VALUES(?,?,?,?)",TENANT,learner,row.moduleCode(),row.semester());
        return load(learner);
    }
}
