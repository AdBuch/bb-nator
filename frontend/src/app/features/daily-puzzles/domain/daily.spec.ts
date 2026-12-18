import { describe, expect, it } from 'vitest';
import { currentStreak, dailyNumber, emptyProgress, recordSolved, unlockedCount } from './daily';

const d = (s: string) => new Date(`${s}T10:00:00`);

describe('daily puzzles', () => {
  it('starts with puzzle 1 and advances daily, wrapping after the last', () => {
    expect(dailyNumber(d('2026-12-18'), 150)).toBe(1);
    expect(dailyNumber(d('2026-12-19'), 150)).toBe(2);
    expect(dailyNumber(d('2027-05-16'), 150)).toBe(150);
    expect(dailyNumber(d('2027-05-17'), 150)).toBe(1);
    expect(dailyNumber(d('2026-01-01'), 150)).toBe(1);
  });

  it('unlocks the archive up to today', () => {
    expect(unlockedCount(d('2026-12-18'), 150)).toBe(1);
    expect(unlockedCount(d('2026-12-25'), 150)).toBe(8);
    expect(unlockedCount(d('2028-01-01'), 150)).toBe(150);
  });

  it('counts a streak only for consecutive daily solves', () => {
    let p = emptyProgress();
    p = recordSolved(p, 'git', 1, 2, d('2026-12-18'), true);
    p = recordSolved(p, 'git', 2, 1, d('2026-12-19'), true);
    expect(p.git.streak).toBe(2);
    p = recordSolved(p, 'git', 2, 1, d('2026-12-19'), true);
    expect(p.git.streak).toBe(2);
    p = recordSolved(p, 'git', 5, 1, d('2026-12-22'), true);
    expect(p.git.streak).toBe(1);
    expect(currentStreak(p.git, d('2026-12-23'))).toBe(1);
    expect(currentStreak(p.git, d('2026-12-25'))).toBe(0);
    p = recordSolved(p, 'sql', 1, 1, d('2026-12-22'), false);
    expect(p.sql.streak).toBe(0);
    expect(p.sql.solved[1]).toBeDefined();
  });
});
