import { describe, expect, it } from 'vitest';
import { GIT_PUZZLES } from './git-puzzles';
import { checkSolved, preparePuzzle, runSetup, runStep } from './puzzle-runner';

describe('revert messages in the goal check', () => {
  it('accept a revert of a merge that was recreated with a new id (#87)', () => {
    const puzzle = GIT_PUZZLES.find(p => p.id === 87)!;
    const { goal } = preparePuzzle(puzzle);
    const engine = runSetup(puzzle.setup);
    for (const step of ['git reset --hard HEAD~1', 'git merge feature/beta', 'git revert -m 1 HEAD']) {
      expect(runStep(engine, step).ok, step).toBe(true);
    }
    expect(checkSolved(engine, goal)).toEqual({ equal: true, problems: [] });
  });

  it('still distinguish reverts of different commits with the same subject', () => {
    const a = runSetup(['c Init', 'c "Fix" a.txt=1', 'git revert --no-edit HEAD']);
    const b = runSetup(['c Init', 'c "Fix" a.txt=2', 'git revert --no-edit HEAD']);
    expect(a.fingerprint()).not.toEqual(b.fingerprint());
  });
});
