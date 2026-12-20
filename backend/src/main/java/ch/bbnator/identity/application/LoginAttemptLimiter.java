package ch.bbnator.identity.application;

import java.util.HashMap;
import java.util.Map;
import java.util.function.LongSupplier;

/** Bounded, per-process fixed window. No usernames or passwords stored. */
public final class LoginAttemptLimiter {
    private record Window(long started, int attempts) {}
    private final Map<String,Window> windows = new HashMap<>();
    private final int limit, capacity;
    private final long duration;
    private final LongSupplier clock;
    public LoginAttemptLimiter(int limit,int capacity,long duration,LongSupplier clock) {
        this.limit=limit; this.capacity=capacity; this.duration=duration; this.clock=clock;
    }
    public synchronized boolean allow(String address) {
        long now=clock.getAsLong();
        windows.entrySet().removeIf(e -> now-e.getValue().started()>=duration);
        Window window=windows.get(address);
        if(window==null) {
            if(windows.size()>=capacity)return false;
            windows.put(address,new Window(now,1));return true;
        }
        if(window.attempts()>=limit)return false;
        windows.put(address,new Window(window.started(),window.attempts()+1));return true;
    }
}
