package ch.bbnator.demo.application;

import ch.bbnator.demo.domain.BivoReferenceIndex;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/** Synthetic planning only: a reference link is not equivalent to competence or evidence. */
public final class DemoPerspectiveService {
    private static final Set<String> PERSPECTIVES=Set.of("COMPANY","MENTOR","APPRENTICE","LEARNING_PATH","UEK","SCHOOL");
    private static final Set<String> STATES=Set.of("PROPOSED","PLANNED","ARCHIVED");
    public record Goal(UUID id, UUID learnerId, String perspective, String title, String referenceCode,
                       LocalDate targetDate, String state, int revision) {}
    public record Draft(String perspective, String title, String referenceCode, LocalDate targetDate,
                        String state, Integer revision) {}
    public interface Repository {
        List<Goal> list(UUID learner);
        Goal create(UUID learner,Draft draft);
        Goal update(UUID learner,UUID id,Draft draft);
    }
    public static final class StaleGoal extends RuntimeException {}
    private final Repository repository;
    public DemoPerspectiveService(Repository repository){this.repository=repository;}
    public List<Goal> list(UUID learner){return repository.list(learner);}
    public Goal create(UUID learner,Draft draft){
        Draft valid=validate(draft,false);
        String state="APPRENTICE".equals(valid.perspective())?"PROPOSED":"PLANNED";
        return repository.create(learner,new Draft(valid.perspective(),valid.title(),valid.referenceCode(),valid.targetDate(),state,null));
    }
    public Goal update(UUID learner,UUID id,Draft draft){return repository.update(learner,id,validate(draft,true));}
    private static Draft validate(Draft draft,boolean update){
        if(draft==null||draft.perspective()==null||!PERSPECTIVES.contains(draft.perspective())||
           draft.title()==null||draft.title().isBlank()||draft.title().length()>160)
            throw new IllegalArgumentException("Invalid perspective or title");
        if(draft.referenceCode()!=null&&!BivoReferenceIndex.CODES.contains(draft.referenceCode()))
            throw new IllegalArgumentException("Unknown reference");
        if(draft.targetDate()!=null&&(draft.targetDate().getYear()<2000||draft.targetDate().getYear()>2100))
            throw new IllegalArgumentException("Invalid planning date");
        if(update&&(draft.revision()==null||draft.revision()<0||draft.state()==null||!STATES.contains(draft.state())))
            throw new IllegalArgumentException("Explicit valid revision and planning state required");
        return new Draft(draft.perspective(),draft.title().trim(),draft.referenceCode(),draft.targetDate(),draft.state(),draft.revision());
    }
}
