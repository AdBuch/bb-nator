package ch.bbnator.identity.application;

import java.net.InetAddress;
import java.net.UnknownHostException;
import java.time.Duration;
import java.util.Arrays;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.Set;

/** Only the explicitly configured immediate proxy can assert a numeric client IP. */
public final class TrustedClientAddress {
    private final String[] hosts;
    private Set<InetAddress> trusted = Set.of();
    private long lastRefresh;
    private boolean initialized;
    private static final long CACHE_TTL = Duration.ofSeconds(30).toNanos();

    public TrustedClientAddress(String trustedHosts) {
        this.hosts = Arrays.stream(trustedHosts.split(",")).map(String::trim)
                .filter(s -> !s.isEmpty()).toArray(String[]::new);
    }

    private synchronized boolean trustedPeer(InetAddress peer) {
        long now = System.nanoTime();
        if (!initialized || now - lastRefresh >= CACHE_TTL) {
            Set<InetAddress> resolved = new HashSet<>();
            for (String host : hosts) {
                try {
                    resolved.addAll(Arrays.asList(InetAddress.getAllByName(host)));
                } catch (UnknownHostException unavailable) {
                    // Drop stale addresses on failed refresh; never trust an unresolved proxy.
                }
            }
            trusted = Set.copyOf(resolved);
            lastRefresh = now;
            initialized = true;
        }
        return trusted.contains(peer);
    }

    public String resolve(String peer, String asserted) {
        InetAddress remote = literal(peer);
        InetAddress client = literal(asserted);
        return remote != null && client != null && trustedPeer(remote)
                ? client.getHostAddress() : peer;
    }

    static String bucket(String address) {
        InetAddress ip = literal(address);
        if (ip == null) return address;
        byte[] bytes = ip.getAddress();
        if (bytes.length == 16) return "v6:" + HexFormat.of().formatHex(bytes, 0, 8);
        return ip.getHostAddress();
    }

    private static InetAddress literal(String value) {
        if (value == null || value.length() > 45) return null;
        try {
            if (value.contains(":")) {
                // A colon-containing numeric IPv6 literal cannot invoke DNS through InetAddress.
                if (!value.matches("[0-9a-fA-F:.]+")) return null;
                return InetAddress.getByName(value);
            }
            String[] octets = value.split("\\.", -1);
            if (octets.length != 4) return null;
            byte[] bytes = new byte[4];
            for (int i = 0; i < 4; i++) {
                if (!octets[i].matches("0|[1-9][0-9]{0,2}")) return null;
                int octet = Integer.parseInt(octets[i]);
                if (octet > 255) return null;
                bytes[i] = (byte) octet;
            }
            return InetAddress.getByAddress(bytes);
        } catch (UnknownHostException invalid) {
            return null;
        }
    }
}
