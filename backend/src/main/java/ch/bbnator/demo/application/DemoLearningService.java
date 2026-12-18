package ch.bbnator.demo.application;

import ch.bbnator.demo.domain.BivoReferenceIndex;
import ch.bbnator.demo.domain.DemoActivity;
import java.time.LocalDate;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

/** Plain Java demo use case. JPA, transactions and tenant context live in infrastructure. */
public final class DemoLearningService {
    public record Learner(UUID id, String name, short semester) {}
    public record Task(UUID id, UUID learnerId, String title, String learningGoal, String status, String evidence,
                       Integer plannedMinutes, String projectKey, List<String> goalCodes) {}
    public record CreateTask(UUID learnerId, String title, String learningGoal, Integer plannedMinutes,
                             String projectKey, List<String> goalCodes) {}
    public record UpdateTask(String status, String evidence) {}
    public record Mapping(String projectKey, List<String> goalCodes) {}
    public record GoalSelection(List<String> goalCodes) {}
    public record Coverage(BivoReferenceIndex.Goal goal, long assigned, long inProgress, long inReview, long done,
                           long verifiedTaskEvidence) {}
    public record Plan(String version, String source, String sourceIndex, String scope, List<String> projectGoalCodes, List<Coverage> coverage) {}

    public interface Repository {
        List<Learner> learners();
        List<DemoActivity.Event> activity(UUID learnerId, DemoActivity.Window window);
        boolean shareGame(DemoActivity.GameShare share);
        List<Task> tasks();
        Task create(CreateTask request);
        Task change(UUID id, UpdateTask request);
        Task map(UUID id, Mapping mapping);
        List<String> projectGoalCodes(String projectKey);
        List<String> replaceProjectGoals(String projectKey,List<String> codes);
    }
    private final Repository repo;
    public DemoLearningService(Repository repo) { this.repo = repo; }

    public List<Learner> learners() { return repo.learners(); }
    public List<Task> tasks() { return repo.tasks(); }
    public List<DemoActivity.Event> activity(UUID learnerId, LocalDate day) {
        if (learnerId != null && repo.learners().stream().noneMatch(l -> l.id().equals(learnerId)))
            throw new IllegalArgumentException("Unknown demo learner");
        return repo.activity(learnerId,DemoActivity.window(day));
    }
    public boolean shareGame(DemoActivity.GameShare input) {
        return repo.shareGame(DemoActivity.validate(input));
    }

    public Plan plan(UUID learnerId, String projectKey) {
        if (learnerId != null && repo.learners().stream().noneMatch(l -> l.id().equals(learnerId)))
            throw new IllegalArgumentException("Unknown demo learner");
        validateProject(projectKey);
        List<Task> selected = repo.tasks().stream()
            .filter(t -> learnerId == null || t.learnerId().equals(learnerId))
            .filter(t -> projectKey == null || Objects.equals(t.projectKey(), projectKey)).toList();
        List<Coverage> rows = BivoReferenceIndex.GOALS.stream().map(goal -> {
            List<Task> linked = selected.stream().filter(t -> t.goalCodes().contains(goal.code())).toList();
            return new Coverage(goal, count(linked,"ASSIGNED"),count(linked,"IN_PROGRESS"),
                count(linked,"IN_REVIEW"),count(linked,"DONE"),
                linked.stream().filter(t -> "DONE".equals(t.status()) && "VERIFIED".equals(t.evidence())).count());
        }).toList();
        return new Plan(BivoReferenceIndex.VERSION,BivoReferenceIndex.SOURCE,BivoReferenceIndex.SOURCE_INDEX,
            "SYNTHETIC_TASK_COVERAGE_ONLY",projectKey == null ? List.of() : repo.projectGoalCodes(projectKey),rows);
    }
    private static long count(List<Task> tasks,String status) {
        return tasks.stream().filter(t -> status.equals(t.status())).count();
    }
    public Task create(CreateTask request) {
        if (request == null || request.learnerId() == null)
            throw new IllegalArgumentException("A known demo learner is required");
        if (request.title() == null || request.title().isBlank() || request.title().length() > 160
            || request.learningGoal() == null || request.learningGoal().isBlank() || request.learningGoal().length() > 160)
            throw new IllegalArgumentException("Title and learning goal must have 1..160 characters");
        Integer minutes = request.plannedMinutes();
        if (minutes != null && (minutes < 15 || minutes > 2400 || minutes % 15 != 0))
            throw new IllegalArgumentException("Planned effort must be 15..2400 minutes in quarter-hour steps");
        Mapping mapping = normalize(new Mapping(request.projectKey(), request.goalCodes()));
        return repo.create(new CreateTask(request.learnerId(),request.title().trim(),request.learningGoal().trim(),
            minutes,mapping.projectKey(),mapping.goalCodes()));
    }
    public List<String> mapProject(String projectKey,GoalSelection request) {
        if (projectKey == null || request == null || request.goalCodes() == null)
            throw new IllegalArgumentException("Explicit project and goal list required");
        Mapping mapping=normalize(new Mapping(projectKey,request.goalCodes()));
        return repo.replaceProjectGoals(projectKey,mapping.goalCodes());
    }
    public Task map(UUID id, Mapping request) {
        if (request == null || request.goalCodes() == null)
            throw new IllegalArgumentException("Explicit goal list required");
        return repo.map(id, normalize(request));
    }
    private static void validateProject(String project) {
        if (project != null && !BivoReferenceIndex.PROJECTS.contains(project))
            throw new IllegalArgumentException("Unknown demo project");
    }
    private static Mapping normalize(Mapping mapping) {
        validateProject(mapping.projectKey());
        List<String> codes = mapping.goalCodes() == null ? List.of() : mapping.goalCodes();
        if (codes.size() > BivoReferenceIndex.CODES.size() || codes.stream().anyMatch(c -> c == null || !BivoReferenceIndex.CODES.contains(c)))
            throw new IllegalArgumentException("Unknown or excessive goal codes");
        return new Mapping(mapping.projectKey(),codes.stream().distinct().sorted().toList());
    }
    public Task change(UUID id, UpdateTask request) {
        if (request == null || request.status() == null || request.evidence() == null
            || !List.of("ASSIGNED","IN_PROGRESS","IN_REVIEW","DONE").contains(request.status())
            || !List.of("MISSING","SUBMITTED","VERIFIED").contains(request.evidence()))
            throw new IllegalArgumentException("Invalid task state");
        if ("VERIFIED".equals(request.evidence()) && !"DONE".equals(request.status()))
            throw new IllegalArgumentException("Evidence can only be verified on completed tasks");
        return repo.change(id, request);
    }
}
