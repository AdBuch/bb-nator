package ch.bbnator.learning.application;

import ch.bbnator.identity.application.SignedInUser;
import ch.bbnator.learning.domain.BivoReferenceIndex;
import ch.bbnator.privacy.domain.Protection;
import java.time.*;
import java.util.*;

public final class LearningService {
 public enum Perspective { COMPANY, MENTOR, APPRENTICE, LEARNING_PATH, UEK, SCHOOL }
 public enum Status { DRAFT, ASSIGNED, IN_PROGRESS, BLOCKED, IN_REVIEW, DONE }
 public enum Kind { QUESTION, BLOCKER, REVIEW, PLATFORM }
 public interface PersonalRecord {}
 @Protection(Protection.Level.B)
 public record Goal(UUID id,Perspective perspective,String title,String referenceCode,int semester,LocalDate dueDate,String state,int revision) implements PersonalRecord {}
 @Protection(Protection.Level.B)
 public record Task(UUID id,String title,String purpose,String criteria,String projectKey,int plannedMinutes,int semester,LocalDate dueDate,Status status,int revision,List<String> referenceCodes,List<UUID> goalIds) implements PersonalRecord {}
 @Protection(Protection.Level.B)
 public record Feedback(UUID id,UUID taskId,UUID authorId,Kind kind,String message,Instant createdAt) implements PersonalRecord {}
 @Protection(Protection.Level.B)
 public record Change(UUID targetId,String action,int revision,Instant happenedAt) implements PersonalRecord {}
 public record Version(String key,String sourceUrl,String sourceHash,LocalDate retrievedOn) {}
 public record Performance(String id,String competence,String text,int kLevel,int page) {}
 @Protection(Protection.Level.B)
 public record Workspace(UUID learnerId,boolean mentor,String versionKey,List<Version> versions,List<Performance> performanceGoals,List<BivoReferenceIndex.Goal> references,List<Goal> goals,List<Task> tasks,List<Feedback> feedback,List<Change> changes) implements PersonalRecord {}
 @Protection(Protection.Level.B)
 public record LearnerSummary(UUID learnerId,String name,Integer semester,boolean self,int open,int review,int blocked,int mapped,long plannedMinutes) implements PersonalRecord {}
 @Protection(Protection.Level.B)
 public record TaskPreview(UUID learnerId,String learnerName,boolean self,UUID taskId,String title,String projectKey,Status status,int plannedMinutes,LocalDate dueDate) implements PersonalRecord {}
 @Protection(Protection.Level.B)
 public record Activity(UUID learnerId,String learnerName,boolean self,UUID taskId,String title,String action,String actorName,Instant occurredAt) implements PersonalRecord {}
 @Protection(Protection.Level.B)
 public record Overview(LocalDate day,List<LearnerSummary> learners,List<TaskPreview> nextTasks,List<TaskPreview> reviews,List<Activity> activity,boolean activityHasMore) implements PersonalRecord {}
 public record GoalDraft(Perspective perspective,String title,String referenceCode,Integer semester,LocalDate dueDate) {}
 public record GoalEdit(String title,String referenceCode,Integer semester,LocalDate dueDate,String state,Integer revision) {}
 public record TaskDraft(String title,String purpose,String criteria,String projectKey,Integer plannedMinutes,Integer semester,LocalDate dueDate,List<String> referenceCodes,List<UUID> goalIds,boolean assign) {}
 public record TaskEdit(TaskDraft draft,Integer revision) {}
 public record Transition(Status status,Integer revision,String feedback) {}
 public record FeedbackDraft(UUID taskId,Kind kind,String message) {}
 public interface Repository {
  Workspace workspace(SignedInUser actor,UUID learner);
  Overview overview(SignedInUser actor,LocalDate day,int offset);
  Goal createGoal(SignedInUser actor,UUID learner,GoalDraft draft);
  Goal editGoal(SignedInUser actor,UUID learner,UUID id,GoalEdit edit);
  void pin(SignedInUser actor,UUID learner,String version);
  Task createTask(SignedInUser actor,UUID learner,TaskDraft draft);
  Task editTask(SignedInUser actor,UUID learner,UUID id,TaskDraft draft,int revision);
  Task changeTask(SignedInUser actor,UUID learner,UUID id,Transition change);
  Feedback feedback(SignedInUser actor,UUID learner,FeedbackDraft draft);
  List<Feedback> feedbackPage(SignedInUser actor,UUID learner,UUID taskId,boolean platform,int limit,int offset);
 }
 private final Repository repo;
 public LearningService(Repository repo){this.repo=repo;}
 private static String text(String value,int max){if(value==null||value.isBlank()||value.length()>max||value.chars().anyMatch(c->Character.isISOControl(c)&&c!='\n'&&c!='\r'&&c!='\t'))throw new IllegalArgumentException();return value.trim();}
 private static void semester(Integer value){if(value==null||value<1||value>8)throw new IllegalArgumentException();}
 private static String reference(String code){if(code==null||code.isBlank())return null;if(!BivoReferenceIndex.CODES.contains(code))throw new IllegalArgumentException();return code;}
 public Workspace workspace(SignedInUser a,UUID learner){return repo.workspace(a,learner);}
 public Overview overview(SignedInUser a,LocalDate day,int offset){if(offset<0||offset>100000)throw new IllegalArgumentException();return repo.overview(a,day==null?LocalDate.now(ZoneId.of("Europe/Zurich")):day,offset);}
 public Goal create(SignedInUser a,UUID learner,GoalDraft d){if(d==null||d.perspective()==null)throw new IllegalArgumentException();semester(d.semester());return repo.createGoal(a,learner,new GoalDraft(d.perspective(),text(d.title(),160),reference(d.referenceCode()),d.semester(),d.dueDate()));}
 public Goal edit(SignedInUser a,UUID learner,UUID id,GoalEdit d){if(d==null||d.revision()==null||d.revision()<0||d.state()==null||!Set.of("PROPOSED","PLANNED","ARCHIVED").contains(d.state()))throw new IllegalArgumentException();semester(d.semester());return repo.editGoal(a,learner,id,new GoalEdit(text(d.title(),160),reference(d.referenceCode()),d.semester(),d.dueDate(),d.state(),d.revision()));}
 public void pin(SignedInUser a,UUID learner,String version){repo.pin(a,learner,text(version,80));}
 private TaskDraft validateTask(TaskDraft d){
  if(d==null||d.projectKey()==null||!BivoReferenceIndex.PROJECTS.contains(d.projectKey())||d.plannedMinutes()==null||d.plannedMinutes()<15||d.plannedMinutes()>2400||d.plannedMinutes()%15!=0)throw new IllegalArgumentException();
  semester(d.semester());var refs=d.referenceCodes()==null?List.<String>of():d.referenceCodes();var goals=d.goalIds()==null?List.<UUID>of():d.goalIds();
  if(refs.size()>25||goals.size()>50||refs.stream().anyMatch(x->x==null||!BivoReferenceIndex.CODES.contains(x))||goals.stream().anyMatch(Objects::isNull)||d.assign()&&refs.isEmpty()&&goals.isEmpty())throw new IllegalArgumentException();
  return new TaskDraft(text(d.title(),160),text(d.purpose(),1000),text(d.criteria(),2000),d.projectKey(),d.plannedMinutes(),d.semester(),d.dueDate(),refs.stream().distinct().toList(),goals.stream().distinct().toList(),d.assign());
 }
 public Task createTask(SignedInUser a,UUID learner,TaskDraft d){return repo.createTask(a,learner,validateTask(d));}
 public Task editTask(SignedInUser a,UUID learner,UUID task,TaskEdit edit){if(edit==null||edit.revision()==null||edit.revision()<0)throw new IllegalArgumentException();return repo.editTask(a,learner,task,validateTask(edit.draft()),edit.revision());}
 public Task change(SignedInUser a,UUID learner,UUID task,Transition d){if(d==null||d.status()==null||d.revision()==null||d.revision()<0)throw new IllegalArgumentException();return repo.changeTask(a,learner,task,new Transition(d.status(),d.revision(),d.feedback()==null||d.feedback().isBlank()?null:text(d.feedback(),2000)));}
 public Feedback feedback(SignedInUser a,UUID learner,FeedbackDraft d){if(d==null||d.kind()==null||(d.kind()==Kind.PLATFORM)!=(d.taskId()==null))throw new IllegalArgumentException();return repo.feedback(a,learner,new FeedbackDraft(d.taskId(),d.kind(),text(d.message(),2000)));}
 public List<Feedback> feedbackPage(SignedInUser a,UUID learner,UUID taskId,boolean platform,int limit,int offset){
  if(platform&&taskId!=null||limit<1||limit>100||offset<0)throw new IllegalArgumentException();
  return repo.feedbackPage(a,learner,taskId,platform,limit,offset);
 }
 public static boolean transitionAllowed(boolean mentor,Status from,Status to){
  return mentor ? (from==Status.DRAFT&&to==Status.ASSIGNED)||(from==Status.IN_REVIEW&&(to==Status.DONE||to==Status.IN_PROGRESS))
   : (from==Status.ASSIGNED&&to==Status.IN_PROGRESS)||(from==Status.IN_PROGRESS&&(to==Status.BLOCKED||to==Status.IN_REVIEW))||(from==Status.BLOCKED&&to==Status.IN_PROGRESS);
 }
}
