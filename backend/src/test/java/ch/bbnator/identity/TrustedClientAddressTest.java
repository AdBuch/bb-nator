package ch.bbnator.identity;
import ch.bbnator.identity.application.TrustedClientAddress;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;
class TrustedClientAddressTest {
 @Test void onlyExplicitPeerIsTrusted(){
  assertThat(new TrustedClientAddress("").resolve("127.0.0.1","192.0.2.1")).isEqualTo("127.0.0.1");
  assertThat(new TrustedClientAddress("127.0.0.1").resolve("127.0.0.2","192.0.2.1")).isEqualTo("127.0.0.2");
  assertThat(new TrustedClientAddress("127.0.0.1").resolve("127.0.0.1","192.0.2.1")).isEqualTo("192.0.2.1");
  assertThat(new TrustedClientAddress("127.0.0.1").resolve("127.0.0.1","192.0.2.2")).isEqualTo("192.0.2.2");
  assertThat(new TrustedClientAddress("127.0.0.1").resolve("127.0.0.1","192.0.2.1, 192.0.2.2")).isEqualTo("127.0.0.1");
  assertThat(new TrustedClientAddress("127.0.0.1").resolve("127.0.0.1","example.org")).isEqualTo("127.0.0.1");
  var trusted=new TrustedClientAddress("127.0.0.1");
  assertThat(trusted.resolve("127.0.0.1","cafe.bad")).isEqualTo("127.0.0.1");
  assertThat(trusted.resolve("127.0.0.1","192.0.2.999")).isEqualTo("127.0.0.1");
  assertThat(trusted.resolve("127.0.0.1","192.0.02.1")).isEqualTo("127.0.0.1");
  assertThat(trusted.resolve("127.0.0.1","2001:db8::1")).startsWith("2001:db8:");
 }
}
