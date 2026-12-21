/**
 * Referenz-Ausfuehrung der Git-Puzzles gegen echtes Git (nur Node, nur Tests).
 *
 * Der Simulator im Browser bleibt die Spiel-Engine. Dieses Modul spielt dieselben Setups und
 * Referenzloesungen in einem echten Repository nach und liefert einen vergleichbaren Zustand.
 * So faellt auf, wenn sich der Simulator anders verhaelt als Git.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync, existsSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { Commit, GitEngine, Tree, tokenize } from './git-engine';
import { GitPuzzle, GitStep, slug } from './puzzle-runner';

/** Vergleichbarer Zustand, unabhaengig von Commit-Hashes. */
export interface ComparableRepo {
  head: string;
  branches: Record<string, string>;
  tags: Record<string, string>;
  remote: Record<string, string>;
  tracking: Record<string, string>;
  index: Record<string, string>;
  work: Record<string, string>;
  stashCount: number;
  busy: boolean;
}

export interface CommitView { message: string; parents: string[]; tree: Tree; }

/** Git schreibt Dateien mit abschliessendem Zeilenumbruch, der Simulator ohne. */
export function normalizeContent(text: string): string {
  const withoutNewline = text.endsWith('\n') ? text.slice(0, -1) : text;
  // Konfliktmarker enthalten den Kurz-Hash des Commits; der ist im Simulator ein anderer.
  return withoutNewline.replace(/^(>>>>>>> )[0-9a-f]{7,40}( \()/gm, '$1<id>$2');
}

/** Commit-IDs in Revert-Nachrichten unterscheiden sich zwischen Simulator und Git. */
function normalizeMessage(message: string): string {
  return message.trimEnd().replace(/^(This reverts commit |changes made to )[0-9a-f]{7,40}/gm, '$1<id>');
}

function normalizeTree(tree: Tree): Record<string, string> {
  return Object.fromEntries(Object.keys(tree).sort().map(k => [k, normalizeContent(tree[k])]));
}

/** Signatur eines Commits aus Nachricht, Dateien und Eltern; Merge-Nachrichten zaehlen nicht. */
export function commitSignature(id: string, read: (id: string) => CommitView, cache = new Map<string, string>()): string {
  const known = cache.get(id);
  if (known) return known;
  const commit = read(id);
  const message = commit.parents.length > 1 ? '<merge>' : normalizeMessage(commit.message);
  const parents = commit.parents.map(p => commitSignature(p, read, cache)).join(',');
  const signature = createHash('sha1').update(`${message}\u0002${JSON.stringify(normalizeTree(commit.tree))}\u0002${parents}`).digest('hex').slice(0, 12);
  cache.set(id, signature);
  return signature;
}

function mapValues(refs: Record<string, string>, sig: (id: string) => string): Record<string, string> {
  return Object.fromEntries(Object.keys(refs).sort().map(k => [k, sig(refs[k])]));
}

/** Zustand des Simulators in derselben Form wie der des echten Repositories. */
export function simulatorView(engine: GitEngine): ComparableRepo {
  const state = engine.state;
  const cache = new Map<string, string>();
  const read = (id: string): CommitView => { const c: Commit = state.commits[id]; return { message: c.message, parents: c.parents, tree: c.tree }; };
  const sig = (id: string) => commitSignature(id, read, cache);
  return {
    head: state.head.kind === 'branch' ? `branch:${state.head.name}` : `detached:${sig(state.head.id)}`,
    branches: mapValues(state.branches, sig),
    tags: mapValues(state.tags, sig),
    remote: state.remote ? mapValues(state.remote.branches, sig) : {},
    tracking: mapValues(state.tracking, sig),
    // Git fuehrt Konfliktdateien im Index nur als Stufen 1–3, nicht als normalen Eintrag.
    index: normalizeTree(Object.fromEntries(Object.entries(state.index).filter(([path]) => !state.conflicts.includes(path)))),
    work: normalizeTree(state.work),
    stashCount: state.stash.length,
    busy: !!state.op || !!state.pendingTodo || state.conflicts.length > 0,
  };
}

// ------------------------------------------------------------------ echtes Repository

const GIT_ENV = {
  GIT_AUTHOR_NAME: 'BB-NATOR', GIT_AUTHOR_EMAIL: 'puzzle@example.invalid',
  GIT_COMMITTER_NAME: 'BB-NATOR', GIT_COMMITTER_EMAIL: 'puzzle@example.invalid',
  GIT_EDITOR: 'true', GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C',
};

export function realGitAvailable(): boolean {
  return spawnSync('git', ['--version']).status === 0;
}

/** Ein echtes Arbeits-Repository mit Bare-Repository als origin, in einem temporaeren Ordner. */
export class RealRepo {
  readonly root = mkdtempSync(join(tmpdir(), 'bbnator-git-'));
  readonly work = join(this.root, 'work');
  readonly origin = join(this.root, 'origin.git');
  private readonly home = join(this.root, 'home');
  private scratchCount = 0;
  private readonly env: NodeJS.ProcessEnv;

  constructor() {
    mkdirSync(this.work);
    mkdirSync(this.home);
    this.env = { PATH: process.env['PATH'], HOME: this.home, ...GIT_ENV };
    writeFileSync(join(this.home, '.gitconfig'),
      '[init]\n\tdefaultBranch = main\n[pull]\n\trebase = false\n[advice]\n\tdetachedHead = false\n[core]\n\tautocrlf = false\n[commit]\n\tgpgsign = false\n');
    this.git(this.work, 'init', '-q');
  }

  dispose(): void { rmSync(this.root, { recursive: true, force: true }); }

  git(cwd: string, ...args: string[]): string {
    return execFileSync('git', args, { cwd, env: this.env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  }

  private tryGit(cwd: string, ...args: string[]): { ok: boolean; out: string } {
    const r = spawnSync('git', args, { cwd, env: this.env, encoding: 'utf8' });
    return { ok: r.status === 0, out: `${r.stdout}${r.stderr}` };
  }

  /** Fuehrt eine Zeile wie im Terminal aus (git, echo, cat, ls, rm, touch). */
  shell(line: string, extraEnv: Record<string, string> = {}): { ok: boolean; out: string } {
    const r = spawnSync('bash', ['-c', line], { cwd: this.work, env: { ...this.env, ...extraEnv }, encoding: 'utf8' });
    return { ok: r.status === 0, out: `${r.stdout}${r.stderr}` };
  }

  writeWork(path: string, content: string): void {
    const full = join(this.work, path);
    mkdirSync(join(full, '..'), { recursive: true });
    writeFileSync(full, content);
  }

  private ensureRemote(): void {
    if (existsSync(this.origin)) return;
    this.git(this.root, 'init', '-q', '--bare', this.origin);
    this.git(this.work, 'remote', 'add', 'origin', this.origin);
  }

  initRemote(branches: string[] | undefined): void {
    this.ensureRemote();
    const names = branches ?? this.git(this.work, 'for-each-ref', '--format=%(refname:short)', 'refs/heads').split('\n').filter(Boolean);
    // Der Simulator behandelt gespiegelte Branches als Upstream (git push -u).
    for (const b of names) this.git(this.work, 'push', '-q', '-u', 'origin', `refs/heads/${b}:refs/heads/${b}`);
  }

  remoteCommit(branch: string, message: string, files: Tree): void {
    this.ensureRemote();
    const scratch = join(this.root, `scratch-${this.scratchCount++}`);
    this.git(this.root, 'init', '-q', scratch);
    this.git(scratch, 'remote', 'add', 'origin', this.origin);
    const exists = this.tryGit(this.root, '--git-dir', this.origin, 'rev-parse', '--verify', '-q', `refs/heads/${branch}`).ok;
    if (exists) {
      this.git(scratch, 'fetch', '-q', 'origin', branch);
      this.git(scratch, 'checkout', '-q', '-B', branch, 'FETCH_HEAD');
    } else {
      this.git(scratch, 'checkout', '-q', '--orphan', branch);
    }
    for (const [p, v] of Object.entries(files)) {
      const full = join(scratch, p);
      mkdirSync(join(full, '..'), { recursive: true });
      writeFileSync(full, v);
    }
    this.git(scratch, 'add', '-A');
    this.git(scratch, 'commit', '-q', '-m', message);
    this.git(scratch, 'push', '-q', 'origin', `HEAD:refs/heads/${branch}`);
  }

  setRemoteBranch(branch: string, rev: string): void {
    this.ensureRemote();
    const sha = this.git(this.work, 'rev-parse', rev).trim();
    this.git(this.work, 'push', '-q', 'origin', `${sha}:refs/oracle/tmp`);
    this.git(this.root, '--git-dir', this.origin, 'update-ref', `refs/heads/${branch}`, sha);
    this.git(this.root, '--git-dir', this.origin, 'update-ref', '-d', 'refs/oracle/tmp');
  }

  deleteRemoteBranch(branch: string): void {
    this.git(this.root, '--git-dir', this.origin, 'update-ref', '-d', `refs/heads/${branch}`);
  }

  /** Interaktiver Rebase: die Todo-Liste des Puzzles ("pick <Betreff>", "reword <Betreff> -> <neu>") auf echte Hashes abbilden. */
  interactiveRebase(command: string, todo: string[]): { ok: boolean; out: string } {
    const editor = join(this.root, 'sequence-editor.cjs');
    writeFileSync(editor, SEQUENCE_EDITOR);
    chmodSync(editor, 0o755);
    return this.shell(command, { GIT_SEQUENCE_EDITOR: `node ${JSON.stringify(editor)}`, BBNATOR_TODO: JSON.stringify(todo) });
  }

  // -------------------------------------------------------------- Zustand auslesen

  private readCommit(gitDir: string, cache: Map<string, CommitView>, blobs: Map<string, string>) {
    return (id: string): CommitView => {
      const known = cache.get(id);
      if (known) return known;
      const raw = this.git(this.root, '--git-dir', gitDir, 'cat-file', 'commit', id);
      const split = raw.indexOf('\n\n');
      const header = raw.slice(0, split);
      const parents = header.split('\n').filter(l => l.startsWith('parent ')).map(l => l.slice(7));
      const view = { message: raw.slice(split + 2), parents, tree: this.readTree(gitDir, id, blobs) };
      cache.set(id, view);
      return view;
    };
  }

  private readTree(gitDir: string, treeish: string, blobs: Map<string, string>): Tree {
    const tree: Tree = {};
    const listing = this.git(this.root, '--git-dir', gitDir, 'ls-tree', '-r', '-z', treeish);
    for (const entry of listing.split('\0').filter(Boolean)) {
      const [meta, path] = entry.split('\t');
      const sha = meta.split(' ')[2];
      if (!blobs.has(sha)) blobs.set(sha, this.git(this.root, '--git-dir', gitDir, 'cat-file', 'blob', sha));
      tree[path] = blobs.get(sha)!;
    }
    return tree;
  }

  private refs(gitDir: string, prefix: string): Record<string, string> {
    const out = this.git(this.root, '--git-dir', gitDir, 'for-each-ref', '--format=%(refname)%00%(objectname)%00%(*objectname)', prefix);
    const refs: Record<string, string> = {};
    for (const line of out.split('\n').filter(Boolean)) {
      const [name, object, peeled] = line.split('\0');
      if (name.endsWith('/HEAD')) continue;
      refs[name.slice(prefix.length)] = peeled || object;
    }
    return refs;
  }

  private workFiles(dir = this.work, files: Tree = {}): Tree {
    for (const name of readdirSync(dir)) {
      if (dir === this.work && name === '.git') continue;
      const full = join(dir, name);
      if (statSync(full).isDirectory()) this.workFiles(full, files);
      else files[relative(this.work, full)] = readFileSync(full, 'utf8');
    }
    return files;
  }

  private indexFiles(blobs: Map<string, string>): { files: Tree; conflicted: boolean } {
    const files: Tree = {};
    let conflicted = false;
    const listing = this.git(this.work, 'ls-files', '-s', '-z');
    for (const entry of listing.split('\0').filter(Boolean)) {
      const [meta, path] = entry.split('\t');
      const [, sha, stage] = meta.split(' ');
      if (stage !== '0') { conflicted = true; continue; }
      if (!blobs.has(sha)) blobs.set(sha, this.git(this.work, 'cat-file', 'blob', sha));
      files[path] = blobs.get(sha)!;
    }
    return { files, conflicted };
  }

  view(): ComparableRepo {
    const localDir = join(this.work, '.git');
    const blobs = new Map<string, string>();
    const localSigs = new Map<string, string>();
    const localRead = this.readCommit(localDir, new Map(), blobs);
    const sig = (id: string) => commitSignature(id, localRead, localSigs);
    const hasRemote = existsSync(this.origin);
    const remoteSig = hasRemote ? (() => {
      const cache = new Map<string, string>();
      const read = this.readCommit(this.origin, new Map(), blobs);
      return (id: string) => commitSignature(id, read, cache);
    })() : sig;
    const symbolic = this.tryGit(this.work, 'symbolic-ref', '-q', '--short', 'HEAD');
    const headCommit = this.tryGit(this.work, 'rev-parse', '-q', '--verify', 'HEAD^{commit}');
    const index = this.indexFiles(blobs);
    const stash = this.tryGit(this.work, 'stash', 'list').out.split('\n').filter(l => l.startsWith('stash@'));
    const busy = index.conflicted || ['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'rebase-merge', 'rebase-apply']
      .some(f => existsSync(join(localDir, f)));
    return {
      head: symbolic.ok ? `branch:${symbolic.out.trim()}` : headCommit.ok ? `detached:${sig(headCommit.out.trim())}` : 'unborn',
      branches: mapValues(this.refs(localDir, 'refs/heads/'), sig),
      tags: mapValues(this.refs(localDir, 'refs/tags/'), sig),
      remote: hasRemote ? mapValues(this.refs(this.origin, 'refs/heads/'), remoteSig) : {},
      tracking: mapValues(this.refs(localDir, 'refs/remotes/origin/'), sig),
      index: normalizeTree(index.files),
      work: normalizeTree(this.workFiles()),
      stashCount: stash.length,
      busy,
    };
  }
}

/** GIT_SEQUENCE_EDITOR: ersetzt die von Git erzeugte Todo-Liste durch die des Puzzles. */
const SEQUENCE_EDITOR = String.raw`#!/usr/bin/env node
const fs = require('fs');
const { execFileSync } = require('child_process');
const file = process.argv[2];
const wanted = JSON.parse(process.env.BBNATOR_TODO || '[]');
const generated = fs.readFileSync(file, 'utf8').split('\n').filter(l => l && !l.startsWith('#'));
// Das Format der Todo-Zeile unterscheidet sich je nach Git-Version ("pick <sha> <Betreff>" oder
// "pick <sha> # <Betreff>"). Deshalb nur den Hash lesen und den Betreff bei Git selbst nachschlagen.
const bySubject = new Map();
for (const line of generated) {
  const m = /^\S+ ([0-9a-f]{4,})\b/.exec(line);
  if (!m) continue;
  const subject = execFileSync('git', ['log', '-1', '--format=%s', m[1]], { encoding: 'utf8' }).trim();
  if (!bySubject.has(subject)) bySubject.set(subject, m[1]);
}
const out = [];
const quote = s => "'" + s.replace(/'/g, "'\\''") + "'";
for (const line of wanted) {
  const m = /^(\w+) (.*?)(?: -> (.*))?$/.exec(line.trim());
  if (!m) throw new Error('Todo-Zeile unbekannt: ' + line);
  const [, action, subject, message] = m;
  const sha = bySubject.get(subject);
  if (!sha) throw new Error('Commit nicht in der Todo-Liste: ' + subject);
  if (action === 'reword') {
    out.push('pick ' + sha);
    out.push('exec git commit -q --amend --allow-empty -m ' + quote(message));
  } else {
    out.push(action + ' ' + sha);
    if (message !== undefined) out.push('exec git commit -q --amend --allow-empty -m ' + quote(message));
  }
}
fs.writeFileSync(file, out.join('\n') + '\n');
`;

// ------------------------------------------------------------------ Puzzle nachspielen

function parseFiles(tokens: string[]): Tree {
  return Object.fromEntries(tokens.map(t => {
    const i = t.indexOf('=');
    return [t.slice(0, i), t.slice(i + 1).replace(/\\n/g, '\n')];
  }));
}

/** Spielt das Setup-Skript eines Puzzles in einem echten Repository nach. */
export function realSetup(repo: RealRepo, lines: string[]): void {
  for (const line of lines) {
    const t = tokenize(line);
    if (t[0] === 'c') {
      const [, msg, ...rest] = t;
      const files = rest.length ? parseFiles(rest) : { [slug(msg)]: msg };
      for (const [p, v] of Object.entries(files)) {
        if (v === '-') repo.git(repo.work, 'rm', '-q', p);
        else repo.writeWork(p, v);
      }
      repo.git(repo.work, 'add', '-A');
      repo.git(repo.work, 'commit', '-q', '-m', msg);
    } else if (t[0] === 'remote' && t[1] === 'init') {
      repo.initRemote(t.length > 2 ? t.slice(2) : undefined);
    } else if (t[0] === 'remote' && t[1] === 'c') {
      const [, , branch, msg, ...rest] = t;
      repo.remoteCommit(branch, msg, rest.length ? parseFiles(rest) : { [slug(msg)]: msg });
    } else if (t[0] === 'remote' && t[1] === 'set') {
      repo.setRemoteBranch(t[2], t[3]);
    } else if (t[0] === 'remote' && t[1] === 'delete') {
      repo.deleteRemoteBranch(t[2]);
    } else if (t[0] === 'write') {
      repo.writeWork(t[1], t.slice(2).join(' ').replace(/\\n/g, '\n'));
    } else if (line.startsWith('!')) {
      repo.shell(line.slice(1).trim());
    } else {
      const r = repo.shell(line);
      if (!r.ok) throw new Error(`Setup-Befehl '${line}' scheitert in echtem Git: ${r.out}`);
    }
  }
}

/** Spielt die Referenzloesung nach; ein "git rebase -i" nimmt die folgende Todo-Liste mit. */
export function realSolution(repo: RealRepo, steps: GitStep[]): void {
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    if (typeof step !== 'string') continue;
    const next = steps[i + 1];
    if (/^git rebase\b.*\s-i\b|^git rebase -i\b/.test(step) && next && typeof next !== 'string') {
      const rebase = repo.interactiveRebase(step, next.todo);
      // Scheitert der Todo-Editor selbst, ist das ein Fehler im Testaufbau, kein Unterschied im Verhalten.
      if (/Todo-Zeile unbekannt|Commit nicht in der Todo-Liste|could not execute editor/.test(rebase.out)) {
        throw new Error(`Interaktiver Rebase '${step}' konnte nicht vorbereitet werden: ${rebase.out}`);
      }
      i++;
    } else {
      repo.shell(step);
    }
  }
}

export interface OracleResult { start: ComparableRepo; goal: ComparableRepo; }

export function runPuzzleInRealGit(puzzle: GitPuzzle): OracleResult {
  const repo = new RealRepo();
  try {
    realSetup(repo, puzzle.setup);
    const start = repo.view();
    realSolution(repo, puzzle.solution);
    return { start, goal: repo.view() };
  } finally {
    repo.dispose();
  }
}

/** Unterschiede als lesbare Liste, z. B. "branches.main". */
export function differences(sim: ComparableRepo, real: ComparableRepo): string[] {
  const problems: string[] = [];
  for (const key of Object.keys(sim) as (keyof ComparableRepo)[]) {
    const a = sim[key], b = real[key];
    if (typeof a === 'object' && a && typeof b === 'object' && b) {
      const names = new Set([...Object.keys(a), ...Object.keys(b)]);
      for (const n of [...names].sort()) {
        const av = (a as Record<string, string>)[n], bv = (b as Record<string, string>)[n];
        if (av !== bv) problems.push(`${key}.${n}: Simulator=${JSON.stringify(av)} Git=${JSON.stringify(bv)}`);
      }
    } else if (a !== b) {
      problems.push(`${key}: Simulator=${JSON.stringify(a)} Git=${JSON.stringify(b)}`);
    }
  }
  return problems;
}
