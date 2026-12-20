package ch.bbnator.identity.application;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.function.LongSupplier;

/** Bounded per-process fixed window; IPv6 clients share a /64 bucket. */
public final class LoginAttemptLimiter {
    private record Window(long started, int attempts) {}
    private final Map<String, Window> windows = new LinkedHashMap<>(16, 0.75f, true);
    private final int limit, capacity;
    private final long duration;
    private final LongSupplier clock;

    public LoginAttemptLimiter(int limit, int capacity, long duration, LongSupplier clock) {
        if (limit < 1 || capacity < 1 || duration < 1) throw new IllegalArgumentException("Invalid login limit");
        this.limit = limit;
        this.capacity = capacity;
        this.duration = duration;
        this.clock = clock;
    }

    public long retryAfterSeconds() {
        return Math.max(1, java.time.Duration.ofNanos(duration).toSeconds());
    }

    public synchronized boolean allow(String address) {
        String key = TrustedClientAddress.bucket(address);
        long now = clock.getAsLong();
        windows.entrySet().removeIf(e -> now - e.getValue().started() >= duration);
        Window window = windows.get(key);
        if (window == null) {
            // Evict the least recently used client instead of denying all unknown clients.
            if (windows.size() >= capacity) windows.remove(windows.keySet().iterator().next());
            windows.put(key, new Window(now, 1));
            return true;
        }
        if (window.attempts() >= limit) return false;
        windows.put(key, new Window(window.started(), window.attempts() + 1));
        return true;
    }
}
