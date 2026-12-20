package ch.bbnator.pilot.infrastructure;

import ch.bbnator.identity.application.SignedInUser;
import ch.bbnator.identity.domain.Role;
import ch.bbnator.pilot.application.PilotAccessService.*;
import ch.bbnator.pilot.application.PilotAccessService;
import ch.bbnator.tenancy.infrastructure.TenantScope;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

/** Explicit tenant and actor filters, in addition to PostgreSQL RLS. Writes serialise within a tenant. */
public class PilotAccessGateway implements PilotAccessService.Repository {
 private final JdbcTemplate jdbc;
 public PilotAccessGateway(JdbcTemplate jdbc){this.jdbc=jdbc;}
 private void bind(SignedInUser a,boolean write){
  TenantScope.bind(jdbc,a.tenantId());
  if(write)jdbc.queryForObject("SELECT 1 FROM pg_advisory_xact_lock(hashtext(?))",Integer.class,"pilot:"+a.tenantId());
 }
 private boolean role(String tenant,UUID id,Role... roles){
  for(Role r:roles){
   if(Boolean.TRUE.equals(jdbc.queryForObject("""
    SELECT EXISTS(SELECT 1 FROM app_user u JOIN role_assignment r ON r.tenant_id=u.tenant_id AND r.user_id=u.id
    WHERE u.tenant_id=? AND u.id=? AND u.active AND r.role=?)
    """,Boolean.class,tenant,id,r.name())))return true;
  }
  return false;
 }
 private void check(SignedInUser a,Role... roles){if(!role(a.tenantId(),a.userId(),roles))throw new Denied();}
 private void event(SignedInUser a,UUID target,String action){
  event(a,target,null,action);
 }
 private void event(SignedInUser a,UUID target,UUID mentor,String action){
  jdbc.update("INSERT INTO pilot_access_event(id,tenant_id,actor_id,target_id,mentor_id,action) VALUES(?,?,?,?,?,?)",UUID.randomUUID(),a.tenantId(),a.userId(),target,mentor,action);
 }
 private void profileRead(SignedInUser actor,UUID target){
  if (actor.userId().equals(target)) return;
  jdbc.update("""
   INSERT INTO pilot_access_event(id,tenant_id,actor_id,target_id,action)
   VALUES(?,?,?,?,'PROFILE_READ')
   ON CONFLICT (tenant_id,actor_id,target_id,((occurred_at AT TIME ZONE 'UTC')::date))
   WHERE action='PROFILE_READ' DO NOTHING
   """,UUID.randomUUID(),actor.tenantId(),actor.userId(),target);
 }
 private static List<String> roles(String csv){return csv==null||csv.isEmpty()?List.of():List.of(csv.split(","));}
 private static final String ROLES="COALESCE((SELECT string_agg(r.role,',' ORDER BY r.role) FROM role_assignment r WHERE r.tenant_id=u.tenant_id AND r.user_id=u.id),'')";
 private Account account(String tenant,UUID id){
  return jdbc.queryForObject("SELECT u.id,u.ldap_subject,u.display_name,u.active,"+ROLES+" FROM app_user u WHERE u.tenant_id=? AND u.id=?",
   (r,n)->new Account(r.getObject(1,UUID.class),r.getString(2),r.getString(3),r.getBoolean(4),roles(r.getString(5))),tenant,id);
 }
 @Override @Transactional(readOnly=true)
 public List<Account> accounts(SignedInUser a){
  bind(a,false);check(a,Role.ADMIN);
  return jdbc.query("SELECT u.id,u.ldap_subject,u.display_name,u.active,"+ROLES+" FROM app_user u WHERE u.tenant_id=? ORDER BY u.display_name,u.id",
   (r,n)->new Account(r.getObject(1,UUID.class),r.getString(2),r.getString(3),r.getBoolean(4),roles(r.getString(5))),a.tenantId());
 }
 @Override @Transactional
 public Account create(SignedInUser a,NewAccount d){
  bind(a,true);check(a,Role.ADMIN);UUID id=UUID.randomUUID();
  if(jdbc.update("INSERT INTO app_user(id,tenant_id,ldap_subject,display_name) VALUES(?,?,?,?) ON CONFLICT (tenant_id,ldap_subject) DO NOTHING",id,a.tenantId(),d.subject(),d.displayName())!=1)throw new Conflict();
  jdbc.update("INSERT INTO role_assignment(id,tenant_id,user_id,role) VALUES(?,?,?,?)",UUID.randomUUID(),a.tenantId(),id,d.role().name());
  event(a,id,"ACCOUNT_CREATED");return account(a.tenantId(),id);
 }
 @Override @Transactional
 public void deactivate(SignedInUser a,UUID target){
  bind(a,true);check(a,Role.ADMIN);
  if(target.equals(a.userId()) || hasAdminRole(a.tenantId(),target)) throw new Denied();
  if(jdbc.update("UPDATE app_user SET active=false WHERE tenant_id=? AND id=? AND active",a.tenantId(),target)!=1)throw new Denied();
  // Revocation is immediate on subsequent requests; do not retain active assignment edges.
  var revoked=jdbc.query("DELETE FROM mentor_assignment WHERE tenant_id=? AND (mentor_id=? OR apprentice_id=?) RETURNING mentor_id,apprentice_id",(r,n)->new Assignment(r.getObject(1,UUID.class),r.getObject(2,UUID.class)),a.tenantId(),target,target);
  for(Assignment assignment:revoked)event(a,assignment.apprenticeId(),assignment.mentorId(),"ASSIGNMENT_REVOKED");
  event(a,target,"ACCOUNT_DEACTIVATED");
 }
 private boolean hasAdminRole(String tenant,UUID target){
  return Boolean.TRUE.equals(jdbc.queryForObject("""
   SELECT EXISTS(SELECT 1 FROM role_assignment WHERE tenant_id=? AND user_id=? AND role='ADMIN')
   """,Boolean.class,tenant,target));
 }
 @Override @Transactional(readOnly=true)
 public List<DirectoryEntry> directory(SignedInUser a){
  bind(a,false);check(a,Role.BB_LEAD);
  return jdbc.query("SELECT u.id,u.display_name,"+ROLES+" FROM app_user u WHERE u.tenant_id=? AND u.active AND EXISTS(SELECT 1 FROM role_assignment r WHERE r.tenant_id=u.tenant_id AND r.user_id=u.id AND r.role IN ('APPRENTICE','MENTOR','BB_LEAD')) ORDER BY u.display_name,u.id",
   (r,n)->new DirectoryEntry(r.getObject(1,UUID.class),r.getString(2),roles(r.getString(3))),a.tenantId());
 }
 @Override @Transactional(readOnly=true)
 public List<Assignment> assignments(SignedInUser a){
  bind(a,false);check(a,Role.BB_LEAD);
  return jdbc.query("SELECT mentor_id,apprentice_id FROM mentor_assignment WHERE tenant_id=? ORDER BY mentor_id,apprentice_id",
   (r,n)->new Assignment(r.getObject(1,UUID.class),r.getObject(2,UUID.class)),a.tenantId());
 }
 @Override @Transactional
 public void assign(SignedInUser a,Pair p,boolean revoke){
  bind(a,true);check(a,Role.BB_LEAD);
  if(revoke){
   if(jdbc.update("DELETE FROM mentor_assignment WHERE tenant_id=? AND mentor_id=? AND apprentice_id=?",a.tenantId(),p.mentorId(),p.apprenticeId())==1)event(a,p.apprenticeId(),p.mentorId(),"ASSIGNMENT_REVOKED");
   return;
  }
  if(!role(a.tenantId(),p.mentorId(),Role.MENTOR,Role.BB_LEAD)||!role(a.tenantId(),p.apprenticeId(),Role.APPRENTICE))throw new Denied();
  if(jdbc.update("INSERT INTO mentor_assignment(id,tenant_id,mentor_id,apprentice_id) VALUES(?,?,?,?) ON CONFLICT DO NOTHING",UUID.randomUUID(),a.tenantId(),p.mentorId(),p.apprenticeId())==1)event(a,p.apprenticeId(),p.mentorId(),"ASSIGNMENT_CREATED");
 }
 private boolean assigned(SignedInUser a,UUID target){
  if (a.userId().equals(target)) return false;
  if (!role(a.tenantId(),a.userId(),Role.MENTOR,Role.BB_LEAD)) return false;
  if (!role(a.tenantId(),target,Role.APPRENTICE)) return false;
  return Boolean.TRUE.equals(jdbc.queryForObject("""
   SELECT EXISTS(SELECT 1 FROM mentor_assignment WHERE tenant_id=? AND mentor_id=? AND apprentice_id=?)
   """,Boolean.class,a.tenantId(),a.userId(),target));
 }
 private static final String PROFILE_SQL="""
  SELECT u.id,u.display_name,p.cohort_id,p.semester,COALESCE(p.revision,0)
  FROM app_user u LEFT JOIN pilot_apprentice_profile p ON p.tenant_id=u.tenant_id AND p.user_id=u.id
  WHERE u.tenant_id=? AND u.active AND EXISTS(SELECT 1 FROM role_assignment r WHERE r.tenant_id=u.tenant_id AND r.user_id=u.id AND r.role='APPRENTICE')
  """;
 private static Profile profile(java.sql.ResultSet r,int n)throws java.sql.SQLException{
  return new Profile(r.getObject(1,UUID.class),r.getString(2),r.getString(3),r.getObject(4,Integer.class),r.getInt(5),false);
 }
 @Override @Transactional
 public List<Profile> profiles(SignedInUser a){
  bind(a,false);check(a,Role.APPRENTICE,Role.MENTOR,Role.BB_LEAD);
  boolean own=role(a.tenantId(),a.userId(),Role.APPRENTICE),mentor=role(a.tenantId(),a.userId(),Role.MENTOR,Role.BB_LEAD);
  var rows=jdbc.query(PROFILE_SQL+"""
   AND ((? AND u.id=?) OR (? AND EXISTS(SELECT 1 FROM mentor_assignment m WHERE m.tenant_id=u.tenant_id AND m.mentor_id=? AND m.apprentice_id=u.id)))
   ORDER BY u.display_name,u.id
   """,PilotAccessGateway::profile,a.tenantId(),own,a.userId(),mentor,a.userId());
  for(Profile row:rows)profileRead(a,row.id());
  return rows.stream().map(row->new Profile(row.id(),row.displayName(),row.cohortId(),row.semester(),row.revision(),mentor&&assigned(a,row.id()))).toList();
 }
 @Override @Transactional
 public Profile update(SignedInUser a,UUID target,ProfileChange c){
  bind(a,true);if(!assigned(a,target))throw new Denied();
  int changed=c.revision()==0
   ?jdbc.update("INSERT INTO pilot_apprentice_profile(tenant_id,user_id,cohort_id,semester,revision) VALUES(?,?,?,?,1) ON CONFLICT DO NOTHING",a.tenantId(),target,c.cohortId(),c.semester())
   :jdbc.update("UPDATE pilot_apprentice_profile SET cohort_id=?,semester=?,revision=revision+1 WHERE tenant_id=? AND user_id=? AND revision=?",c.cohortId(),c.semester(),a.tenantId(),target,c.revision());
  if(changed!=1)throw new Conflict();
  event(a,target,"PROFILE_UPDATED");
  var row=jdbc.queryForObject(PROFILE_SQL+" AND u.id=?",PilotAccessGateway::profile,a.tenantId(),target);
  return new Profile(row.id(),row.displayName(),row.cohortId(),row.semester(),row.revision(),true);
 }
 @Override @Transactional(readOnly=true)
 public List<Audit> audit(SignedInUser a,String action,int limit,int offset){
  bind(a,false);check(a,Role.AUDITOR);
  return jdbc.query("""
   SELECT actor_id,target_id,mentor_id,action,occurred_at FROM pilot_access_event
   WHERE tenant_id=? AND (?='' OR action=?)
   ORDER BY occurred_at DESC,id DESC LIMIT ? OFFSET ?
   """,(r,n)->new Audit(r.getObject(1,UUID.class),r.getObject(2,UUID.class),r.getObject(3,UUID.class),
    r.getString(4),r.getTimestamp(5).toInstant()),a.tenantId(),action,action,limit,offset);
 }
}
