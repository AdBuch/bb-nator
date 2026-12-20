package ch.bbnator.pilot.interfaces.rest;
import ch.bbnator.identity.application.SignedInUser;
import ch.bbnator.pilot.application.PilotAccessService;
import ch.bbnator.pilot.application.PilotAccessService.*;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.UUID;

@RestController
@org.springframework.context.annotation.Profile("!demo")
@ConditionalOnProperty(name="bbnator.pilot.enabled",havingValue="true")
@RequestMapping("/api/v1/pilot")
public class PilotAccessController{
 private final PilotAccessService service;
 public PilotAccessController(PilotAccessService service){this.service=service;}
 @GetMapping("/accounts") List<Account> accounts(@AuthenticationPrincipal SignedInUser a){return service.accounts(a);}
 @PostMapping("/accounts") ResponseEntity<Account> create(@AuthenticationPrincipal SignedInUser a,@RequestBody NewAccount d){return ResponseEntity.status(HttpStatus.CREATED).body(service.create(a,d));}
 @PostMapping("/accounts/{id}/deactivate") ResponseEntity<Void> deactivate(@AuthenticationPrincipal SignedInUser a,@PathVariable UUID id){service.deactivate(a,id);return ResponseEntity.noContent().build();}
 @GetMapping("/directory") List<DirectoryEntry> directory(@AuthenticationPrincipal SignedInUser a){return service.directory(a);}
 @GetMapping("/assignments") List<Assignment> assignments(@AuthenticationPrincipal SignedInUser a){return service.assignments(a);}
 @PostMapping("/assignments") ResponseEntity<Void> assign(@AuthenticationPrincipal SignedInUser a,@RequestBody Pair p){service.assign(a,p,false);return ResponseEntity.noContent().build();}
 @PostMapping("/assignments/revoke") ResponseEntity<Void> revoke(@AuthenticationPrincipal SignedInUser a,@RequestBody Pair p){service.assign(a,p,true);return ResponseEntity.noContent().build();}
 @GetMapping("/profiles") List<Profile> profiles(@AuthenticationPrincipal SignedInUser a){return service.profiles(a);}
 @PatchMapping("/profiles/{id}") Profile update(@AuthenticationPrincipal SignedInUser a,@PathVariable UUID id,@RequestBody ProfileChange c){return service.update(a,id,c);}
 @GetMapping("/audit") List<Audit> audit(@AuthenticationPrincipal SignedInUser a,
   @RequestParam(defaultValue="") String action,@RequestParam(defaultValue="100") int limit,
   @RequestParam(defaultValue="0") int offset){return service.audit(a,action,limit,offset);}
 @ExceptionHandler(Denied.class) ResponseEntity<Void> denied(){return ResponseEntity.status(HttpStatus.FORBIDDEN).build();}
 @ExceptionHandler(Conflict.class) ResponseEntity<Void> conflict(){return ResponseEntity.status(HttpStatus.CONFLICT).build();}
 @ExceptionHandler(IllegalArgumentException.class) ResponseEntity<Void> bad(){return ResponseEntity.badRequest().build();}
}
