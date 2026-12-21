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

    /** Browser-Spiele, deren Ergebnis freiwillig geteilt werden kann. Anzahl wie in frontend/.../daily-puzzles/domain. */
    public enum Game {
        GIT("git", "GIT_GAME", "Daily Rebase", 150),
        SQL("sql", "SQL_GAME", "Daily Query", 150),
        PROMPT("prompt", "PROMPT_GAME", "Daily Prompt", 30);

        private final String key, source, title;
        private final int puzzles;
        Game(String key, String source, String title, int puzzles) { this.key = key; this.source = source; this.title = title; this.puzzles = puzzles; }
        public String source() { return source; }
        public String title() { return title; }
        public static Game of(String key) {
            for (Game game : values()) if (game.key.equals(key)) return game;
            throw new IllegalArgumentException("Invalid demo game share");
        }
    }
    public static Window window(LocalDate day) {
        if (day == null) throw new IllegalArgumentException("Day required");
        return new Window(day.atStartOfDay(ZONE).toInstant(),day.plusDays(1).atStartOfDay(ZONE).toInstant());
    }
    public static GameShare validate(GameShare share) {
        if (share == null || share.learnerId() == null || share.puzzleId() == null)
            throw new IllegalArgumentException("Invalid demo game share");
        Game game = Game.of(share.game());
        if (share.puzzleId() < 1 || share.puzzleId() > game.puzzles)
            throw new IllegalArgumentException("Invalid demo game share");
        return share;
    }
}
