package ch.bbnator.demo.interfaces.rest;

import ch.bbnator.demo.application.DemoPerspectiveService;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.UUID;

@Profile("demo")
@RestController
@RequestMapping("/api/v1/demo/learners/{learner}/perspectives")
public class DemoPerspectiveController {
    private final DemoPerspectiveService service;
    public DemoPerspectiveController(DemoPerspectiveService service){this.service=service;}
    @GetMapping
    List<DemoPerspectiveService.Goal> list(@PathVariable UUID learner){return service.list(learner);}
    @PostMapping
    ResponseEntity<DemoPerspectiveService.Goal> create(@PathVariable UUID learner,@RequestBody DemoPerspectiveService.Draft draft){
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(learner,draft));
    }
    @PatchMapping("/{id}")
    DemoPerspectiveService.Goal update(@PathVariable UUID learner,@PathVariable UUID id,@RequestBody DemoPerspectiveService.Draft draft){
        return service.update(learner,id,draft);
    }
    @ExceptionHandler(IllegalArgumentException.class)
    ResponseEntity<String> invalid(IllegalArgumentException ex){return ResponseEntity.badRequest().body(ex.getMessage());}
    @ExceptionHandler(DemoPerspectiveService.StaleGoal.class)
    ResponseEntity<Void> stale(){return ResponseEntity.status(HttpStatus.CONFLICT).build();}
}
