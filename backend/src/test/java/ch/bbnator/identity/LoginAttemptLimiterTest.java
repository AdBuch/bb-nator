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
  assertThat(limiter.allow("c")).isTrue(); // Eject oldest, do not lock all new clients.
  assertThat(limiter.allow("c")).isTrue();
  assertThat(limiter.allow("c")).isFalse();
  clock.set(10);
  assertThat(limiter.allow("c")).isTrue();
  assertThat(limiter.allow("a")).isTrue();
 }
 @Test void ipv6PrefixSharesBucket(){
  var limiter=new LoginAttemptLimiter(2,2,10,()->0L);
  assertThat(limiter.allow("2001:db8:1234:1::1")).isTrue();
  assertThat(limiter.allow("2001:db8:1234:1::2")).isTrue();
  assertThat(limiter.allow("2001:db8:1234:1::3")).isFalse();
  assertThat(limiter.allow("2001:db8:1234:2::1")).isTrue();
 }
}
