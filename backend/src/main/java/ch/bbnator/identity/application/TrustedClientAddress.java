package ch.bbnator.identity.application;

import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.Arrays;
import java.util.List;

/** Trust only the configured immediate proxy; never arbitrary X-Forwarded-For. */
public final class TrustedClientAddress {
    private TrustedClientAddress() {}
    public static String resolve(String peer,String asserted,String trustedHosts) {
        if (asserted==null || asserted.length()>45 || !asserted.matches("[0-9a-fA-F:.]+") ||
                (!asserted.contains(".") && !asserted.contains(":"))) return peer;
        try {
            InetAddress remote=InetAddress.getByName(peer);
            List<String> hosts=Arrays.stream(trustedHosts.split(",")).map(String::trim).filter(s->!s.isEmpty()).toList();
            for(String host:hosts) {
                try {
                    if(Arrays.asList(InetAddress.getAllByName(host)).contains(remote)) {
                        return InetAddress.getByName(asserted).getHostAddress();
                    }
                } catch(UnknownHostException unavailable) {
                    // Invalid/unavailable configured proxy fails closed.
                }
            }
        } catch(UnknownHostException invalid) {
            return peer;
        }
        return peer;
    }
}
