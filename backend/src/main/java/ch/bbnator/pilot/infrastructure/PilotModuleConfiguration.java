package ch.bbnator.pilot.infrastructure;
import ch.bbnator.pilot.application.PilotAccessService;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
@Configuration
@Profile("!demo")
@ConditionalOnProperty(name="bbnator.pilot.enabled",havingValue="true")
public class PilotModuleConfiguration{
 @Bean PilotAccessService.Repository pilotRepository(JdbcTemplate jdbc,Environment env,@Value("${server.servlet.session.cookie.secure:false}") boolean secure,@Value("${bbnator.auth.ldap.allow-insecure:false}") boolean insecure){
  if(!secure)throw new IllegalStateException("Pilot requires SESSION_COOKIE_SECURE=true");
  if(insecure&&!java.util.Arrays.asList(env.getActiveProfiles()).contains("test"))throw new IllegalStateException("Pilot requires LDAPS; insecure LDAP is test-only");
  return new PilotAccessGateway(jdbc);
}
 @Bean ch.bbnator.learning.application.LearningService.Repository learningRepository(JdbcTemplate jdbc){
  return new ch.bbnator.learning.infrastructure.LearningGateway(jdbc);
 }
 @Bean ch.bbnator.learning.application.LearningService learningService(ch.bbnator.learning.application.LearningService.Repository repository){
  return new ch.bbnator.learning.application.LearningService(repository);
 }
 @Bean PilotAccessService pilotAccessService(PilotAccessService.Repository repo){return new PilotAccessService(repo);}
}
