package ch.bbnator.identity;
import ch.bbnator.identity.application.TrustedClientAddress;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;
class TrustedClientAddressTest {
 @Test void onlyExplicitPeerIsTrusted(){
  assertThat(TrustedClientAddress.resolve("127.0.0.1","192.0.2.1","")).isEqualTo("127.0.0.1");
  assertThat(TrustedClientAddress.resolve("127.0.0.2","192.0.2.1","127.0.0.1")).isEqualTo("127.0.0.2");
  assertThat(TrustedClientAddress.resolve("127.0.0.1","192.0.2.1","127.0.0.1")).isEqualTo("192.0.2.1");
  assertThat(TrustedClientAddress.resolve("127.0.0.1","192.0.2.2","127.0.0.1")).isEqualTo("192.0.2.2");
  assertThat(TrustedClientAddress.resolve("127.0.0.1","192.0.2.1, 192.0.2.2","127.0.0.1")).isEqualTo("127.0.0.1");
  assertThat(TrustedClientAddress.resolve("127.0.0.1","example.org","127.0.0.1")).isEqualTo("127.0.0.1");
 }
}
