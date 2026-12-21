// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { GIT_PUZZLES } from './git-puzzles';
import { preparePuzzle, runSetup } from './puzzle-runner';
import { differences, realGitAvailable, runPuzzleInRealGit, simulatorView } from './real-git-oracle';

/**
 * Differenztest: Jedes Puzzle laeuft im Simulator und in echtem Git.
 * Start- und Zielzustand muessen uebereinstimmen (Commits inhaltlich, Branches, Tags, origin,
 * Tracking-Branches, Index, Arbeitsverzeichnis, Anzahl Stashes, offener Vorgang).
 */
describe.skipIf(!realGitAvailable())('git simulator matches real git', () => {
  for (const puzzle of GIT_PUZZLES) {
    it(`#${puzzle.id} ${puzzle.title}`, () => {
      const real = runPuzzleInRealGit(puzzle);
      expect(differences(simulatorView(runSetup(puzzle.setup)), real.start), 'Startzustand').toEqual([]);
      expect(differences(simulatorView(preparePuzzle(puzzle).goalEngine), real.goal), 'Zielzustand').toEqual([]);
    });
  }
});
