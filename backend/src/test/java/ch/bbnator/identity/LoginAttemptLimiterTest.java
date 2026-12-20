package ch.bbnator.identity;
import ch.bbnator.identity.application.LoginAttemptLimiter;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;
class LoginAttemptLimiterTest {
 @Test void boundedAndExpires(){
  var clock=new AtomicLong();
  var limiter=new LoginAttemptLimiter(2,2,10,clock::get);
  assertThat(limiter.allow("a")).isTrue();
  assertThat(limiter.allow("a")).isTrue();
  assertThat(limiter.allow("a")).isFalse();
  assertThat(limiter.allow("b")).isTrue();
  assertThat(limiter.allow("c")).isFalse();
  clock.set(10);
  assertThat(limiter.allow("c")).isTrue();
  assertThat(limiter.allow("a")).isTrue();
 }
}
