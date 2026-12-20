package ch.bbnator.demo.interfaces.rest;

import ch.bbnator.demo.application.DemoBbwPlanService;
import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@Profile("demo")
@RestController
@RequestMapping("/api/v1/demo/learners/{learner}/bbw-plan")
public class DemoBbwPlanController {
    private final DemoBbwPlanService service;
    public DemoBbwPlanController(DemoBbwPlanService service){this.service=service;}
    @GetMapping
    DemoBbwPlanService.Plan get(@PathVariable UUID learner){return service.get(learner);}
    @PatchMapping
    DemoBbwPlanService.Plan save(@PathVariable UUID learner,@RequestBody DemoBbwPlanService.Draft draft){return service.save(learner,draft);}
    @ExceptionHandler(IllegalArgumentException.class)
    ResponseEntity<String> invalid(IllegalArgumentException ex){return ResponseEntity.badRequest().body(ex.getMessage());}
    @ExceptionHandler(DemoBbwPlanService.StalePlan.class)
    ResponseEntity<Void> stale(){return ResponseEntity.status(HttpStatus.CONFLICT).build();}
}
