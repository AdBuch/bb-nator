import { describe, expect, it } from 'vitest';
import { runSetup } from './puzzle-runner';

const msgs = (g: ReturnType<typeof runSetup>, rev = 'HEAD') =>
  g.run(`git log ${rev}`).output.split('\n').map(l => l.replace(/^\S+ (\([^)]*\) )?/, ''));

describe('git engine', () => {
  it('commits, branches and fast-forward merges', () => {
    const g = runSetup(['c A', 'git switch -c feature', 'c B', 'git switch main']);
    expect(g.run('git merge feature').output).toContain('Fast-forward');
    expect(g.state.branches['main']).toBe(g.state.branches['feature']);
  });

  it('creates merge commits with two parents', () => {
    const g = runSetup(['c A', 'git switch -c feature', 'c B', 'git switch main', 'c C']);
    expect(g.run('git merge feature').ok).toBe(true);
    expect(g.state.commits[g.headCommit()!].parents).toHaveLength(2);
    expect(Object.keys(g.state.work).sort()).toEqual(['a.txt', 'b.txt', 'c.txt']);
  });

  it('reports conflicts and resolves them', () => {
    const g = runSetup(['c A x=1', 'git switch -c f', 'c B x=2', 'git switch main', 'c C x=3']);
    const r = g.run('git merge f');
    expect(r.ok).toBe(false);
    expect(g.state.work['x']).toContain('<<<<<<<');
    expect(g.run('git add x').ok).toBe(false);
    expect(g.run('git commit -m done').ok).toBe(false);
    g.run('git checkout --theirs x');
    expect(g.state.work['x']).toBe('2');
    g.run('git add x');
    expect(g.run('git commit').ok).toBe(true);
    expect(g.state.op).toBeNull();
  });

  it('rebases a branch onto main', () => {
    const g = runSetup(['c A', 'git switch -c f', 'c B', 'c C', 'git switch main', 'c D', 'git switch f']);
    expect(g.run('git rebase main').ok).toBe(true);
    expect(msgs(g)).toEqual(['C', 'B', 'D', 'A']);
    expect(g.currentBranch()).toBe('f');
  });

  it('rebase --onto moves only part of a branch', () => {
    const g = runSetup(['c A', 'git switch -c base', 'c B', 'git switch -c top', 'c C', 'git switch main']);
    g.run('git rebase --onto main base top');
    expect(msgs(g)).toEqual(['C', 'A']);
  });

  it('interactive rebase squashes, rewords and drops', () => {
    const g = runSetup(['c A', 'c B', 'c C', 'c D']);
    const r = g.run('git rebase -i HEAD~3');
    expect(r.todo).toHaveLength(3);
    const res = g.submitTodo(['pick B', 'fixup C', 'reword D -> D neu']);
    expect(res.ok).toBe(true);
    expect(msgs(g)).toEqual(['D neu', 'B', 'A']);
    expect(Object.keys(g.headTree()).sort()).toEqual(['a.txt', 'b.txt', 'c.txt', 'd.txt']);
  });

  it('cherry-picks ranges and skips duplicates', () => {
    const g = runSetup(['c A', 'git switch -c f', 'c B', 'c C', 'c D', 'git switch main']);
    g.run('git cherry-pick f~2..f');
    expect(msgs(g)).toEqual(['D', 'C', 'A']);
  });

  it('reverts a commit', () => {
    const g = runSetup(['c A', 'c B']);
    g.run('git revert HEAD');
    expect(msgs(g)[0]).toBe('Revert "B"');
    expect(Object.keys(g.state.work)).toEqual(['a.txt']);
  });

  it('stashes and pops changes', () => {
    const g = runSetup(['c A x=1', 'write x 2']);
    g.run('git stash');
    expect(g.state.work['x']).toBe('1');
    g.run('git stash pop');
    expect(g.state.work['x']).toBe('2');
    expect(g.state.stash).toHaveLength(0);
  });

  it('rejects non-fast-forward pushes', () => {
    const g = runSetup(['c A', 'remote init', 'remote c main R', 'c L']);
    expect(g.run('git push').ok).toBe(false);
    g.run('git pull --rebase');
    expect(g.run('git push').ok).toBe(true);
    expect(msgs(g)).toEqual(['L', 'R', 'A']);
  });

  it('force-with-lease protects unseen remote work', () => {
    const g = runSetup(['c A', 'remote init', 'remote c main R', 'git commit --amend -m A2']);
    expect(g.run('git push --force-with-lease').ok).toBe(false);
    expect(g.run('git push --force').ok).toBe(true);
  });

  it('recovers via reflog', () => {
    const g = runSetup(['c A', 'c B', 'git reset --hard HEAD~1']);
    g.run('git reset --hard HEAD@{1}');
    expect(msgs(g)).toEqual(['B', 'A']);
  });

  it('abort removes merge-generated conflict files that are deleted on one side', () => {
    const setup = ['c Init keep.js=1 gone.js=1', 'git switch -c f', 'c F keep.js=2 gone.js=2', 'git switch main', 'c M keep.js=3 gone.js=-'];
    for (const abort of ['git merge --abort', 'git reset --hard']) {
      const g = runSetup(setup);
      const before = g.fingerprint();
      g.run('git merge f');
      expect(g.state.work['gone.js']).toContain('<<<<<<<');
      expect(g.untrackedFiles()).not.toContain('gone.js');
      expect(g.run(abort).ok).toBe(true);
      expect(g.state.work['gone.js']).toBeUndefined();
      expect(g.fingerprint()).toEqual(before);
    }
  });

  it('rebase --abort restores the working tree after a delete/modify conflict', () => {
    const g = runSetup(['c Init x.js=1', 'git switch -c f', 'c F x.js=2', 'git switch main', 'c M x.js=-', 'git switch f']);
    const before = g.fingerprint();
    g.run('git rebase main');
    expect(g.run('git rebase --abort').ok).toBe(true);
    expect(g.fingerprint()).toEqual(before);
  });

  it('reset with a revision and paths only touches those paths', () => {
    for (const cmd of ['git reset HEAD debug.log', 'git reset -- debug.log', 'git reset HEAD -- debug.log', 'git reset debug.log']) {
      const g = runSetup(['c Init', 'write app.ts v2', 'write debug.log trace', 'git add app.ts debug.log']);
      expect(g.run(cmd).ok).toBe(true);
      expect(g.state.index['app.ts']).toBe('v2');
      expect(g.state.index['debug.log']).toBeUndefined();
      expect(g.state.work['debug.log']).toBe('trace');
    }
    const g = runSetup(['c Init cfg=1', 'c Change cfg=2']);
    g.run('git reset HEAD~1 cfg');
    expect(g.state.index['cfg']).toBe('1');
    expect(g.state.work['cfg']).toBe('2');
    expect(g.run('git reset --hard HEAD cfg').ok).toBe(false);
  });

  it('git clean -n only previews', () => {
    for (const cmd of ['git clean -n', 'git clean -fn', 'git clean -f --dry-run', 'git clean -nfd']) {
      const g = runSetup(['c Init', 'write tmp.txt x']);
      const r = g.run(cmd);
      expect(r.ok).toBe(true);
      expect(r.output).toContain('tmp.txt');
      expect(g.state.work['tmp.txt']).toBe('x');
    }
    const g = runSetup(['c Init', 'write tmp.txt x']);
    expect(g.run('git clean').ok).toBe(false);
    g.run('git clean -fd');
    expect(g.state.work['tmp.txt']).toBeUndefined();
  });

  it('git clean respects pathspecs', () => {
    const g = runSetup(['c Init', 'write build.log x', 'write out.js y', 'write tmp/a.txt z']);
    g.run('git clean -f build.log');
    expect(Object.keys(g.state.work).sort()).toEqual(['init.txt', 'out.js', 'tmp/a.txt']);
    g.run('git clean -f tmp');
    expect(Object.keys(g.state.work).sort()).toEqual(['init.txt', 'out.js']);
    g.run('git clean -f *.js');
    expect(Object.keys(g.state.work)).toEqual(['init.txt']);
  });

  it('accepts alternative conflict resolutions (rm + add -A, restore --staged --worktree)', () => {
    const del = runSetup(['c Init legacy.js=v1 app.js=v1', 'git switch -c fix', 'c Patch legacy.js=v2 app.js=v2', 'git switch main', 'c Drop legacy.js=-']);
    del.run('git merge fix');
    del.run('rm legacy.js');
    expect(del.run('git add -A').ok).toBe(true);
    expect(del.run('git commit').ok).toBe(true);
    expect(del.headTree()['legacy.js']).toBeUndefined();
    for (const add of ['git add legacy.js']) {
      const g = runSetup(['c Init legacy.js=v1', 'git switch -c fix', 'c Patch legacy.js=v2', 'git switch main', 'c Drop legacy.js=-']);
      g.run('git merge fix'); g.run('rm legacy.js');
      expect(g.run(add).ok).toBe(true);
      expect(g.run('git commit').ok).toBe(true);
    }
    const ours = runSetup(['c Init l.json=10', 'git switch -c f', 'c Raise l.json=50', 'git switch main', 'c Set l.json=100']);
    ours.run('git merge f');
    ours.run('git restore --worktree l.json');
    expect(ours.state.conflicts).toEqual(['l.json']);
    ours.run('git restore --staged --worktree l.json');
    expect(ours.run('git commit').ok).toBe(true);
    expect(ours.headTree()['l.json']).toBe('100');
  });
});
