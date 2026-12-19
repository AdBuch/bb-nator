package ch.bbnator.demo;
import ch.bbnator.demo.domain.DemoActivity;
import org.junit.jupiter.api.Test;
import java.time.LocalDate;
import java.time.Duration;
import static org.assertj.core.api.Assertions.assertThat;
class DemoActivityTest {
 @Test void swissDayUsesCalendarBoundariesNotFixed24Hours(){
   var shortDay=DemoActivity.window(LocalDate.of(2026,3,29));
   var longDay=DemoActivity.window(LocalDate.of(2026,10,25));
   assertThat(Duration.between(shortDay.from(),shortDay.until()).toHours()).isEqualTo(23);
   assertThat(Duration.between(longDay.from(),longDay.until()).toHours()).isEqualTo(25);
 }
}
