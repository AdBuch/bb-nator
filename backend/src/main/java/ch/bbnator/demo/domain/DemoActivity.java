package ch.bbnator.demo.domain;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.UUID;

/** Synthetic, educational workflow events only. No attendance or surveillance inference. */
public final class DemoActivity {
    private DemoActivity() {}
    public static final ZoneId ZONE = ZoneId.of("Europe/Zurich");
    public record Window(Instant from, Instant until) {}
    public record Event(UUID id, UUID learnerId, String occurredAt, String source, String kind,
                        String title, String detail, String origin, String reference) {}
    public record GameShare(UUID learnerId, String game, Integer puzzleId) {}
    public static Window window(LocalDate day) {
        if (day == null) throw new IllegalArgumentException("Day required");
        return new Window(day.atStartOfDay(ZONE).toInstant(),day.plusDays(1).atStartOfDay(ZONE).toInstant());
    }
    public static GameShare validate(GameShare share) {
        if (share == null || share.learnerId() == null || share.puzzleId() == null ||
            share.puzzleId() < 1 || share.puzzleId() > 150 ||
            (!"git".equals(share.game()) && !"sql".equals(share.game())))
            throw new IllegalArgumentException("Invalid demo game share");
        return share;
    }
}
