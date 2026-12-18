package ch.bbnator.demo.interfaces.rest;

import ch.bbnator.demo.application.DemoLearningService;
import ch.bbnator.demo.domain.DemoActivity;
import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.UUID;

/** Only available in explicit demo profile and local-only Docker binding. */
@Profile("demo")
@RestController
@RequestMapping("/api/v1/demo")
public class DemoLearningController {
    private final DemoLearningService service;
    public DemoLearningController(DemoLearningService service) { this.service = service; }

    @GetMapping("/learners")
    List<DemoLearningService.Learner> learners() { return service.learners(); }

    @GetMapping("/tasks")
    List<DemoLearningService.Task> tasks() { return service.tasks(); }

    @GetMapping("/activity")
    List<DemoActivity.Event> activity(@RequestParam @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate day,@RequestParam(required=false) UUID learnerId) {
        return service.activity(learnerId,day);
    }

    @PostMapping("/activity/game-share")
    Map<String,Boolean> shareGame(@RequestBody DemoActivity.GameShare input) {
        return Map.of("created",service.shareGame(input));
    }

    @GetMapping("/plan")
    DemoLearningService.Plan plan(@RequestParam(required=false) UUID learnerId,
                                  @RequestParam(required=false) String projectKey) {
        return service.plan(learnerId,projectKey);
    }

    @PatchMapping("/projects/{key}/goals")
    List<String> mapProject(@PathVariable String key, @RequestBody DemoLearningService.GoalSelection selection) {
        return service.mapProject(key,selection);
    }

    @PatchMapping("/tasks/{id}/mapping")
    DemoLearningService.Task map(@PathVariable UUID id, @RequestBody DemoLearningService.Mapping mapping) {
        return service.map(id,mapping);
    }

    @PostMapping("/tasks")
    ResponseEntity<DemoLearningService.Task> create(@RequestBody DemoLearningService.CreateTask input) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(input));
    }

    @PatchMapping("/tasks/{id}")
    DemoLearningService.Task update(@PathVariable UUID id, @RequestBody DemoLearningService.UpdateTask input) {
        return service.change(id,input);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    ResponseEntity<String> badRequest(IllegalArgumentException ex) {
        return ResponseEntity.badRequest().body(ex.getMessage());
    }
}
