package ch.bbnator.pilot.application;

import ch.bbnator.identity.application.SignedInUser;
import ch.bbnator.identity.domain.Role;
import ch.bbnator.privacy.domain.Protection;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/** Role decisions are server-side. The tenant and actor always come from the authenticated session. */
public final class PilotAccessService {
 public interface PersonalRecord {}
 @Protection(Protection.Level.A)
 public record Account(UUID id,String subject,String displayName,boolean active,List<String> roles) implements PersonalRecord {}
 @Protection(Protection.Level.B)
 public record Assignment(UUID mentorId,UUID apprenticeId) implements PersonalRecord {}
 @Protection(Protection.Level.B)
 public record Profile(UUID id,String displayName,String cohortId,Integer semester,int revision,boolean editable) implements PersonalRecord {}
 @Protection(Protection.Level.A)
 public record Audit(UUID actorId,UUID targetId,UUID mentorId,String action,Instant occurredAt) implements PersonalRecord {}
 @Protection(Protection.Level.A)
 public record DirectoryEntry(UUID id,String displayName,List<String> roles) implements PersonalRecord{}
 public record NewAccount(String subject,String displayName,Role role){}
 public record Pair(UUID mentorId,UUID apprenticeId){}
 public record ProfileChange(String cohortId,Integer semester,Integer revision){}
 public static final class Denied extends RuntimeException{}
 public static final class Conflict extends RuntimeException{}
 public interface Repository {
  List<Account> accounts(SignedInUser actor);
  Account create(SignedInUser actor,NewAccount draft);
  void deactivate(SignedInUser actor,UUID target);
  List<DirectoryEntry> directory(SignedInUser actor);
  List<Assignment> assignments(SignedInUser actor);
  void assign(SignedInUser actor,Pair pair,boolean revoke);
  List<Profile> profiles(SignedInUser actor);
  Profile update(SignedInUser actor,UUID target,ProfileChange change);
  List<Audit> audit(SignedInUser actor,String action,int limit,int offset);
 }
 private static final Set<Role> PROVISIONABLE=Set.of(Role.APPRENTICE,Role.MENTOR,Role.BB_LEAD,Role.AUDITOR);
 private static final Set<String> COHORTS=Set.of("bbw-app2023-v4","bbw-app2024-v3","bbw-app2025-v2","bbw-app2026-v1");
 private static final Set<String> AUDIT_ACTIONS=Set.of("ACCOUNT_CREATED","ACCOUNT_DEACTIVATED","ASSIGNMENT_CREATED","ASSIGNMENT_REVOKED","PROFILE_READ","PROFILE_UPDATED");
 private final Repository repo;
 public PilotAccessService(Repository repo){this.repo=repo;}
 private static void require(SignedInUser actor,Role... roles){
  if(actor==null||java.util.Arrays.stream(roles).noneMatch(actor.roles()::contains))throw new Denied();
 }
 public List<Account> accounts(SignedInUser a){require(a,Role.ADMIN);return repo.accounts(a);}
 public Account create(SignedInUser a,NewAccount d){
  require(a,Role.ADMIN);
  if (!validAccount(d)) throw new IllegalArgumentException("Invalid account fields");
  return repo.create(a,new NewAccount(d.subject().trim(),d.displayName().trim(),d.role()));
 }
 private static boolean validAccount(NewAccount draft) {
  return draft != null && validText(draft.subject(),255)
   && validText(draft.displayName(),120) && draft.role()!=null && PROVISIONABLE.contains(draft.role());
 }
 private static boolean validText(String value,int maximum) {
  return value!=null && !value.isBlank() && value.length()<=maximum
   && value.chars().noneMatch(Character::isISOControl);
 }
 public void deactivate(SignedInUser a,UUID target){require(a,Role.ADMIN);if(a.userId().equals(target))throw new Denied();repo.deactivate(a,target);}
 public List<DirectoryEntry> directory(SignedInUser a){require(a,Role.BB_LEAD);return repo.directory(a);}
 public List<Assignment> assignments(SignedInUser a){require(a,Role.BB_LEAD);return repo.assignments(a);}
 public void assign(SignedInUser a,Pair p,boolean revoke){
  require(a,Role.BB_LEAD);
  if(p==null||p.mentorId()==null||p.apprenticeId()==null||p.mentorId().equals(p.apprenticeId()))throw new IllegalArgumentException("Invalid assignment");
  repo.assign(a,p,revoke);
 }
 public List<Profile> profiles(SignedInUser a){require(a,Role.APPRENTICE,Role.MENTOR,Role.BB_LEAD);return repo.profiles(a);}
 public Profile update(SignedInUser a,UUID target,ProfileChange c){
  require(a,Role.MENTOR,Role.BB_LEAD);
  if (!validProfile(c)) throw new IllegalArgumentException("Invalid profile");
  return repo.update(a,target,c);
 }
 private static boolean validProfile(ProfileChange change) {
  return change!=null && change.cohortId()!=null && COHORTS.contains(change.cohortId())
   && change.semester()!=null && change.semester()>=1 && change.semester()<=8
   && change.revision()!=null && change.revision()>=0;
 }
 public List<Audit> audit(SignedInUser a,String action,int limit,int offset){
  require(a,Role.AUDITOR);
  if(action==null || (!action.isEmpty() && !AUDIT_ACTIONS.contains(action))
      || limit<1 || limit>200 || offset<0) throw new IllegalArgumentException("Invalid audit query");
  return repo.audit(a,action,limit,offset);
 }
}
