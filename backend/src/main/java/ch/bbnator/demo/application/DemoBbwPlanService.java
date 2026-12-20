package ch.bbnator.demo.application;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/** Planning decisions only, not course booking, attendance, results or competence. */
public final class DemoBbwPlanService {
    private static final Set<String> COHORTS=Set.of("bbw-app2023-v4","bbw-app2024-v3","bbw-app2025-v2","bbw-app2026-v1");
    private static final Set<String> MODULES=Set.of("162","431","231","319","164","293","117","122","346","426","320","322","347","254","165","114","450","306","183","323","321","324","241","245","187","106","294","210","295","223","335");
    public record Override(String moduleCode,Integer semester){}
    public record Plan(String cohortId,int revision,List<Override> overrides){}
    public record Draft(String cohortId,Integer revision,List<Override> overrides){}
    public interface Repository {
        Plan get(UUID learner);
        Plan replace(UUID learner,Draft draft);
    }
    public static final class StalePlan extends RuntimeException{}
    private final Repository repository;
    public DemoBbwPlanService(Repository repository){this.repository=repository;}
    public Plan get(UUID learner){return repository.get(learner);}
    public Plan save(UUID learner,Draft draft){
        if(draft==null||draft.cohortId()==null||!COHORTS.contains(draft.cohortId())||draft.revision()==null||draft.revision()<0||draft.overrides()==null||draft.overrides().size()>MODULES.size())
            throw new IllegalArgumentException("Explicit known cohort, revision and module list required");
        Set<String> seen=new HashSet<>();
        for(Override row:draft.overrides()){
            if(row==null||row.moduleCode()==null||!MODULES.contains(row.moduleCode())||!seen.add(row.moduleCode())||row.semester()==null||row.semester()<1||row.semester()>8)
                throw new IllegalArgumentException("Invalid or duplicate module or semester");
        }
        return repository.replace(learner,draft);
    }
}
