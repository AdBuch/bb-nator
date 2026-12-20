package ch.bbnator.learning.interfaces.rest;

import ch.bbnator.identity.application.SignedInUser;
import ch.bbnator.learning.application.LearningService;
import ch.bbnator.learning.application.LearningService.*;
import ch.bbnator.pilot.application.PilotAccessService.Denied;
import ch.bbnator.pilot.application.PilotAccessService.Conflict;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@Profile("!demo")
@ConditionalOnProperty(name="bbnator.pilot.enabled",havingValue="true")
@RequestMapping("/api/v1/learning/{learner}")
public class LearningController {
 private final LearningService service;
 public LearningController(LearningService service){this.service=service;}
 @GetMapping Workspace workspace(@AuthenticationPrincipal SignedInUser actor,@PathVariable UUID learner){return service.workspace(actor,learner);}
 @PostMapping("/goals") Goal goal(@AuthenticationPrincipal SignedInUser actor,@PathVariable UUID learner,@RequestBody GoalDraft draft){return service.create(actor,learner,draft);}
 @PatchMapping("/goals/{id}") Goal edit(@AuthenticationPrincipal SignedInUser actor,@PathVariable UUID learner,@PathVariable UUID id,@RequestBody GoalEdit change){return service.edit(actor,learner,id,change);}
 @PostMapping("/version") ResponseEntity<Void> version(@AuthenticationPrincipal SignedInUser actor,@PathVariable UUID learner,@RequestBody VersionPin pin){if(pin==null)throw new IllegalArgumentException();service.pin(actor,learner,pin.versionKey());return ResponseEntity.noContent().build();}
 public record VersionPin(String versionKey){}
 @PostMapping("/tasks") Task task(@AuthenticationPrincipal SignedInUser actor,@PathVariable UUID learner,@RequestBody TaskDraft draft){return service.createTask(actor,learner,draft);}
 @PutMapping("/tasks/{id}") Task draft(@AuthenticationPrincipal SignedInUser actor,@PathVariable UUID learner,@PathVariable UUID id,@RequestBody TaskEdit edit){return service.editTask(actor,learner,id,edit);}
 @PatchMapping("/tasks/{id}") Task change(@AuthenticationPrincipal SignedInUser actor,@PathVariable UUID learner,@PathVariable UUID id,@RequestBody Transition change){return service.change(actor,learner,id,change);}
 @GetMapping("/feedback") java.util.List<Feedback> feedbackPage(@AuthenticationPrincipal SignedInUser actor,@PathVariable UUID learner,
   @RequestParam(required=false) UUID taskId,@RequestParam(defaultValue="false") boolean platform,
   @RequestParam(defaultValue="50") int limit,@RequestParam(defaultValue="0") int offset){
  return service.feedbackPage(actor,learner,taskId,platform,limit,offset);
 }
 @PostMapping("/feedback") Feedback feedback(@AuthenticationPrincipal SignedInUser actor,@PathVariable UUID learner,@RequestBody FeedbackDraft draft){return service.feedback(actor,learner,draft);}
 @ExceptionHandler(Denied.class) ResponseEntity<Void> denied(){return ResponseEntity.status(403).build();}
 @ExceptionHandler(Conflict.class) ResponseEntity<Void> conflict(){return ResponseEntity.status(409).build();}
 @ExceptionHandler(IllegalArgumentException.class) ResponseEntity<Void> invalid(){return ResponseEntity.badRequest().build();}
}
