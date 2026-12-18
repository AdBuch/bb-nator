import { describe, expect, it } from 'vitest';
import { GIT_PUZZLES } from './git-puzzles';
import { checkSolved, preparePuzzle, runSetup, runStep } from './puzzle-runner';

describe('git puzzles', () => {
  it('have unique, consecutive ids', () => {
    expect(GIT_PUZZLES.map(p => p.id)).toEqual(GIT_PUZZLES.map((_, i) => i + 1));
  });

  it('solutions do not depend on concrete hashes (extra commits beforehand still solve)', () => {
    const failing: number[] = [];
    for (const p of GIT_PUZZLES) {
      const text = JSON.stringify(p.solution);
      if (/@\{|ORIG_HEAD/.test(text)) continue;
      const { goal } = preparePuzzle(p);
      const g = runSetup(p.setup);
      if (g.state.op || g.state.conflicts.length || !g.headCommit()) continue;
      const before = g.snapshot();
      g.run('git stash -u');
      g.state.seq += 17; // simuliert zusaetzliche, wieder verworfene Commits
      g.state.stash = before.stash; g.state.work = before.work; g.state.index = before.index;
      for (const s of p.solution) runStep(g, s);
      if (!checkSolved(g, goal).equal) failing.push(p.id);
    }
    expect(failing).toEqual([]);
  });

  for (const p of GIT_PUZZLES) {
    it(`#${p.id} ${p.title}: reference solution reaches the goal and the start is not solved`, () => {
      const { start, goal, stepErrors } = preparePuzzle(p);
      expect(stepErrors).toEqual([]);
      expect(checkSolved(runSetup(p.setup), goal).equal, 'Start ist bereits geloest').toBe(false);
      const g = runSetup(p.setup);
      expect(start.fingerprint()).toEqual(g.fingerprint());
      expect(goal.busy, 'Ziel hat offenen Vorgang').toBe(false);
      expect(p.hints.length).toBeGreaterThan(0);
    });
  }
});
