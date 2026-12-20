package ch.bbnator.learning.interfaces.rest;
import ch.bbnator.identity.application.SignedInUser;
import ch.bbnator.learning.application.LearningService;
import ch.bbnator.learning.application.LearningService.Overview;
import ch.bbnator.pilot.application.PilotAccessService.Denied;
import java.time.LocalDate;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
@RestController
@Profile("!demo")
@ConditionalOnProperty(name="bbnator.pilot.enabled",havingValue="true")
@RequestMapping("/api/v1/learning/overview")
public class LearningOverviewController {
 private final LearningService service;
 public LearningOverviewController(LearningService service){this.service=service;}
 @GetMapping Overview overview(@AuthenticationPrincipal SignedInUser actor,@RequestParam(required=false) LocalDate day,@RequestParam(defaultValue="0") int offset){return service.overview(actor,day,offset);}
 @ExceptionHandler(Denied.class) ResponseEntity<Void> denied(){return ResponseEntity.status(403).build();}
 @ExceptionHandler(IllegalArgumentException.class) ResponseEntity<Void> invalid(){return ResponseEntity.badRequest().build();}
}
