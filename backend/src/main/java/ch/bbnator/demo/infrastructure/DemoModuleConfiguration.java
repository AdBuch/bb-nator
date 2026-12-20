package ch.bbnator.demo.infrastructure;

import ch.bbnator.demo.application.DemoLearningService;
import ch.bbnator.demo.application.DemoPerspectiveService;
import ch.bbnator.demo.application.DemoBbwPlanService;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;

@Configuration
@Profile("demo")
public class DemoModuleConfiguration {
    @Bean
    DemoBbwPlanService demoBbwPlanService(DemoBbwPlanService.Repository repository){return new DemoBbwPlanService(repository);}

    @Bean
    DemoPerspectiveService demoPerspectiveService(DemoPerspectiveService.Repository repository){return new DemoPerspectiveService(repository);}

    @Bean
    DemoLearningService demoLearningService(DemoLearningService.Repository repository) {
        return new DemoLearningService(repository);
    }
}
