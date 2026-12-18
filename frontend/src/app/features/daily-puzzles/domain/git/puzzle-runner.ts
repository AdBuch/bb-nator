import { GitEngine, GitResult, RepoFingerprint, Tree, compareFingerprints, tokenize } from './git-engine';

export type GitStep = string | { todo: string[] };

export interface GitPuzzle {
  id: number;
  title: string;
  topic: string;
  /** 1 (leicht) bis 5 (Boss) */
  level: number;
  story: string;
  goal: string;
  hints: string[];
  /** Setup-Skript: "c Nachricht [datei=inhalt …]", "remote init", "remote c <branch> Nachricht [datei=inhalt …]", "remote set <branch> <rev>", "remote delete <branch>", "write datei inhalt", "!befehl" (darf scheitern) oder normale Befehle */
  setup: string[];
  /** Referenzloesung; daraus wird der Zielzustand berechnet. */
  solution: GitStep[];
}

function parseFiles(tokens: string[]): Tree {
  const files: Tree = {};
  for (const t of tokens) {
    const i = t.indexOf('=');
    if (i <= 0) throw new Error(`Setup: ungueltige Dateiangabe '${t}'`);
    files[t.slice(0, i)] = t.slice(i + 1).replace(/\\n/g, '\n');
  }
  return files;
}

export function slug(message: string): string {
  return message.toLowerCase().replace(/[äÄ]/g, 'ae').replace(/[öÖ]/g, 'oe').replace(/[üÜ]/g, 'ue').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) + '.txt';
}

export function runSetup(lines: string[]): GitEngine {
  const g = new GitEngine();
  for (const line of lines) {
    const t = tokenize(line);
    if (t[0] === 'c') {
      const [, msg, ...rest] = t;
      const files = rest.length ? parseFiles(rest) : { [slug(msg)]: msg };
      for (const [p, v] of Object.entries(files)) {
        if (v === '-') { const r = g.run(`git rm ${p}`); if (!r.ok) throw new Error(`Setup '${line}': ${r.output}`); continue; }
        g.state.work[p] = v;
      }
      must(g, line, g.run('git add -A'));
      must(g, line, g.run(`git commit -m ${JSON.stringify(msg)}`));
    } else if (t[0] === 'remote' && t[1] === 'init') {
      g.initRemote(t.slice(2).length ? t.slice(2) : undefined);
    } else if (t[0] === 'remote' && t[1] === 'c') {
      const [, , branch, msg, ...rest] = t;
      g.remoteCommit(branch, msg, rest.length ? parseFiles(rest) : { [slug(msg)]: msg });
    } else if (t[0] === 'remote' && t[1] === 'set') {
      if (!g.state.remote) g.initRemote([]);
      g.state.remote!.branches[t[2]] = g.resolve(t[3]);
    } else if (t[0] === 'remote' && t[1] === 'delete') {
      delete g.state.remote!.branches[t[2]];
    } else if (t[0] === 'write') {
      g.state.work[t[1]] = t.slice(2).join(' ').replace(/\\n/g, '\n');
    } else if (line.startsWith('!')) {
      g.run(line.slice(1).trim());
    } else {
      must(g, line, g.run(line));
    }
  }
  return g;
}

function must(_g: GitEngine, line: string, r: GitResult): void {
  if (!r.ok) throw new Error(`Setup-Befehl '${line}' fehlgeschlagen: ${r.output}`);
}

export function runStep(g: GitEngine, step: GitStep): GitResult {
  if (typeof step === 'string') return g.run(step);
  return g.submitTodo(step.todo);
}

export interface PreparedPuzzle { start: GitEngine; goal: RepoFingerprint; goalEngine: GitEngine; stepErrors: string[]; }

export function preparePuzzle(p: GitPuzzle): PreparedPuzzle {
  const start = runSetup(p.setup);
  const goalEngine = new GitEngine(start.snapshot());
  const stepErrors: string[] = [];
  for (const s of p.solution) {
    const r = runStep(goalEngine, s);
    // Ein gemeldeter Konflikt ist erwartet; jeder andere Fehler deutet auf eine kaputte Referenzloesung.
    if (!r.ok && !goalEngine.state.conflicts.length) stepErrors.push(`${JSON.stringify(s)}: ${r.output}`);
  }
  return { start, goal: goalEngine.fingerprint(), goalEngine, stepErrors };
}

export function checkSolved(g: GitEngine, goal: RepoFingerprint) {
  return compareFingerprints(g.fingerprint(), goal);
}
