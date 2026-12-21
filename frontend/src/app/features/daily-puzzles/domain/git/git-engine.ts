/**
 * Kleiner, deterministischer Git-Simulator fuer die Tagesraetsel.
 *
 * Modell: Jeder Commit speichert einen vollstaendigen Dateibaum (Pfad -> Inhalt).
 * Zusammenfuehrungen arbeiten dateiweise (3-Wege-Vergleich pro Datei). Aendern beide
 * Seiten dieselbe Datei unterschiedlich, entsteht ein Konflikt mit Konfliktmarkern.
 */

export type Tree = Record<string, string>;

export interface Commit {
  id: string;
  parents: string[];
  message: string;
  tree: Tree;
  seq: number;
}

type Head = { kind: 'branch'; name: string } | { kind: 'detached'; id: string };

interface StashEntry { message: string; base: string; index: Tree; work: Tree; }

interface TodoItem { action: 'pick' | 'reword' | 'squash' | 'fixup' | 'drop' | 'edit'; commit: string; message?: string; }

interface SequencerOp {
  kind: 'rebase' | 'cherry-pick' | 'revert';
  /** Branch, der am Ende umgehaengt wird (nur rebase). */
  branch: string | null;
  origHead: string;
  origHeadRef: Head;
  todo: TodoItem[];
  /** Gerade angewendeter Schritt (bei Konflikt oder edit). */
  current: TodoItem | null;
  /** Fuer revert: Elternteil bei Merge-Commits. */
  mainline?: number;
  /** Merge-Nachricht fuer squash-Ketten. */
  pendingMessage?: string;
  stoppedForEdit?: boolean;
}

interface MergeOp { kind: 'merge'; mergeHead: string; message: string; origHead: string; }

export interface PendingTodo { base: string; branch: string | null; origHead: string; origHeadRef: Head; lines: string[]; }

export interface GitResult { ok: boolean; output: string; /** gesetzt, wenn ein interaktiver Rebase auf die Todo-Liste wartet */ todo?: string[]; }

export interface RemoteState { branches: Record<string, string>; }

export interface GitState {
  commits: Record<string, Commit>;
  branches: Record<string, string>;
  tags: Record<string, string>;
  head: Head;
  index: Tree;
  work: Tree;
  conflicts: string[];
  stash: StashEntry[];
  reflog: { id: string; msg: string }[];
  op: SequencerOp | MergeOp | null;
  pendingTodo: PendingTodo | null;
  remote: RemoteState | null;
  tracking: Record<string, string>;
  seq: number;
  origHead: string | null;
}

// ---------------------------------------------------------------- Hilfen

function cyrb53(str: string, seed = 7): number {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

export function shortHash(text: string): string {
  return cyrb53(text).toString(16).padStart(14, '0').slice(-7);
}

function canonTree(t: Tree): string {
  return Object.keys(t).sort().map(k => k + '\u0000' + t[k]).join('\u0001');
}

function treesEqual(a: Tree, b: Tree): boolean { return canonTree(a) === canonTree(b); }

function clone<T>(x: T): T { return JSON.parse(JSON.stringify(x)) as T; }

export function tokenize(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quote: string | null = null;
  let has = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quote) {
      if (c === quote) { quote = null; continue; }
      if (c === '\\' && quote === '"' && i + 1 < line.length && (line[i + 1] === '"' || line[i + 1] === '\\')) { cur += line[++i]; continue; }
      cur += c; continue;
    }
    if (c === '"' || c === "'") { quote = c; has = true; continue; }
    if (/\s/.test(c)) { if (has || cur) { out.push(cur); cur = ''; has = false; } continue; }
    cur += c; has = true;
  }
  if (has || cur) out.push(cur);
  return out;
}

const MARK_OURS = '<<<<<<< ';
const MARK_MID = '=======';
const MARK_END = '>>>>>>> ';

function conflictText(ours: string | undefined, theirs: string | undefined, oursLabel: string, theirsLabel: string): string {
  return `${MARK_OURS}${oursLabel}\n${ours ?? ''}\n${MARK_MID}\n${theirs ?? ''}\n${MARK_END}${theirsLabel}`;
}

interface MergeTreeResult { tree: Tree; conflicts: string[]; }

/** Dateiweiser 3-Wege-Merge. */
function mergeTrees(base: Tree, ours: Tree, theirs: Tree, oursLabel: string, theirsLabel: string, favor?: 'ours' | 'theirs'): MergeTreeResult {
  const paths = new Set([...Object.keys(base), ...Object.keys(ours), ...Object.keys(theirs)]);
  const tree: Tree = {};
  const conflicts: string[] = [];
  for (const p of [...paths].sort()) {
    const b = base[p], o = ours[p], t = theirs[p];
    let r: string | undefined;
    if (o === t) r = o;
    else if (b === o) r = t;
    else if (b === t) r = o;
    else if (favor === 'ours') r = o;
    else if (favor === 'theirs') r = t;
    else {
      conflicts.push(p);
      r = conflictText(o, t, oursLabel, theirsLabel);
    }
    if (r !== undefined) tree[p] = r;
  }
  return { tree, conflicts };
}

function hasMarkers(text: string | undefined): boolean {
  return !!text && text.includes(MARK_OURS) && text.includes(MARK_END);
}

// ---------------------------------------------------------------- Engine

export class GitEngine {
  state: GitState;

  constructor(state?: GitState) {
    this.state = state ?? {
      commits: {}, branches: {}, tags: {}, head: { kind: 'branch', name: 'main' },
      index: {}, work: {}, conflicts: [], stash: [], reflog: [], op: null, pendingTodo: null,
      remote: null, tracking: {}, seq: 0, origHead: null,
    };
  }

  snapshot(): GitState { return clone(this.state); }
  restore(s: GitState): void { this.state = clone(s); }

  // ------------------------------------------------------------ Grundlagen

  headCommit(): string | null {
    const h = this.state.head;
    if (h.kind === 'detached') return h.id;
    return this.state.branches[h.name] ?? null;
  }

  headTree(): Tree {
    const id = this.headCommit();
    return id ? this.state.commits[id].tree : {};
  }

  currentBranch(): string | null { return this.state.head.kind === 'branch' ? this.state.head.name : null; }

  private newCommit(parents: string[], message: string, tree: Tree): string {
    const seq = ++this.state.seq;
    const id = shortHash(`${seq}|${message}|${parents.join(',')}|${canonTree(tree)}`);
    this.state.commits[id] = { id, parents, message, tree: clone(tree), seq };
    return id;
  }

  /** Setzt HEAD (bzw. den aktuellen Branch) auf einen Commit und schreibt das Reflog. */
  private moveHead(id: string, msg: string): void {
    const h = this.state.head;
    if (h.kind === 'branch') this.state.branches[h.name] = id;
    else this.state.head = { kind: 'detached', id };
    this.state.reflog.unshift({ id, msg });
  }

  private checkoutTree(tree: Tree): void {
    const untracked = this.untrackedFiles();
    const work: Tree = clone(tree);
    for (const p of untracked) work[p] = this.state.work[p];
    this.state.index = clone(tree);
    this.state.work = work;
  }

  untrackedFiles(): string[] {
    const head = this.headTree();
    // Pfade mit ungelöstem Konflikt sind keine unversionierten Dateien, auch wenn sie in Index und HEAD fehlen.
    return Object.keys(this.state.work).filter(p => !(p in this.state.index) && !(p in head) && !this.state.conflicts.includes(p)).sort();
  }

  private isClean(): boolean {
    const head = this.headTree();
    if (!treesEqual(head, this.state.index)) return false;
    for (const p of new Set([...Object.keys(head), ...Object.keys(this.state.work)])) {
      if (!(p in head) && !(p in this.state.index)) continue; // untracked
      if (head[p] !== this.state.work[p]) return false;
    }
    return true;
  }

  ancestors(id: string): Set<string> {
    const seen = new Set<string>();
    const stack = [id];
    while (stack.length) {
      const c = stack.pop()!;
      if (seen.has(c)) continue;
      seen.add(c);
      stack.push(...this.state.commits[c].parents);
    }
    return seen;
  }

  isAncestor(a: string, b: string): boolean { return this.ancestors(b).has(a); }

  mergeBase(a: string, b: string): string | null {
    const aa = this.ancestors(a);
    const common = [...this.ancestors(b)].filter(x => aa.has(x));
    if (!common.length) return null;
    const best = common.filter(c => !common.some(o => o !== c && this.isAncestor(c, o)));
    best.sort((x, y) => this.state.commits[y].seq - this.state.commits[x].seq);
    return best[0];
  }

  /** Commits in b, die nicht in a sind (a..b), aelteste zuerst. */
  range(a: string | null, b: string): string[] {
    const excl = a ? this.ancestors(a) : new Set<string>();
    return [...this.ancestors(b)].filter(x => !excl.has(x)).sort((x, y) => this.state.commits[x].seq - this.state.commits[y].seq);
  }

  // ------------------------------------------------------------ Revisionen

  resolve(rev: string): string {
    const r = this.tryResolve(rev);
    if (!r) throw new GitError(`fatal: '${rev}' ist keine gültige Revision`);
    return r;
  }

  tryResolve(rev: string): string | null {
    if (!rev) return null;
    const m = /^(.*?)((?:[~^]\d*)*)$/.exec(rev);
    if (!m) return null;
    let base = m[1];
    const suffix = m[2];
    let id: string | null = null;
    const reflogMatch = /^(?:HEAD)?@\{(\d+)\}$/.exec(base);
    if (base === 'HEAD' || base === '@') id = this.headCommit();
    else if (reflogMatch) id = this.state.reflog[Number(reflogMatch[1])]?.id ?? null;
    else if (base === 'ORIG_HEAD') id = this.state.origHead;
    else if (base === 'MERGE_HEAD' && this.state.op?.kind === 'merge') id = this.state.op.mergeHead;
    else if (base in this.state.branches) id = this.state.branches[base];
    else if (base in this.state.tags) id = this.state.tags[base];
    else if (base.startsWith('origin/') && base.slice(7) in this.state.tracking) id = this.state.tracking[base.slice(7)];
    else if (base.startsWith('refs/heads/') && base.slice(11) in this.state.branches) id = this.state.branches[base.slice(11)];
    else if (/^stash(@\{\d+\})?$/.test(base)) {
      return null;
    } else if (/^[0-9a-f]{4,}$/.test(base)) {
      const hits = Object.keys(this.state.commits).filter(c => c.startsWith(base));
      if (hits.length === 1) id = hits[0];
    }
    if (!id) return null;
    const re = /([~^])(\d*)/g;
    let mm: RegExpExecArray | null;
    while ((mm = re.exec(suffix))) {
      const n = mm[2] === '' ? 1 : Number(mm[2]);
      if (mm[1] === '~') {
        for (let i = 0; i < n; i++) { id = this.state.commits[id!].parents[0] ?? null; if (!id) return null; }
      } else {
        if (n === 0) continue;
        id = this.state.commits[id!].parents[n - 1] ?? null;
        if (!id) return null;
      }
    }
    return id;
  }

  label(id: string): string { return `${id} ${this.state.commits[id].message.split('\n')[0]}`; }

  // ------------------------------------------------------------ Ausfuehren

  run(line: string): GitResult {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return { ok: true, output: '' };
    try {
      const redirect = /^echo\s+(.*?)\s*(>>?)\s*(\S+)$/.exec(trimmed);
      if (redirect) return this.echo(redirect[1], redirect[2] === '>>', redirect[3]);
      const args = tokenize(trimmed);
      const [cmd, ...rest] = args;
      switch (cmd) {
        case 'git': return this.git(rest);
        case 'cat': return this.cat(rest);
        case 'ls': return { ok: true, output: Object.keys(this.state.work).sort().join('\n') };
        case 'rm': return this.rm(rest);
        case 'touch': return this.touch(rest);
        default: return { ok: false, output: `${cmd}: Befehl nicht unterstützt. Erlaubt: git, echo, cat, ls, rm, touch` };
      }
    } catch (e) {
      if (e instanceof GitError) return { ok: false, output: e.message };
      throw e;
    }
  }

  private echo(raw: string, append: boolean, file: string): GitResult {
    const toks = tokenize(raw);
    const text = toks.join(' ');
    const prev = this.state.work[file];
    this.state.work[file] = append && prev !== undefined ? prev + '\n' + text : text;
    return { ok: true, output: '' };
  }

  private cat(files: string[]): GitResult {
    const out: string[] = [];
    for (const f of files) {
      if (!(f in this.state.work)) return { ok: false, output: `cat: ${f}: Datei nicht gefunden` };
      out.push(this.state.work[f]);
    }
    return { ok: true, output: out.join('\n') };
  }

  private rm(files: string[]): GitResult {
    for (const f of files.filter(x => !x.startsWith('-'))) {
      if (!(f in this.state.work)) return { ok: false, output: `rm: ${f}: Datei nicht gefunden` };
      delete this.state.work[f];
    }
    return { ok: true, output: '' };
  }

  private touch(files: string[]): GitResult {
    for (const f of files) if (!(f in this.state.work)) this.state.work[f] = '';
    return { ok: true, output: '' };
  }

  private git(args: string[]): GitResult {
    const [sub, ...a] = args;
    switch (sub) {
      case 'status': return this.status();
      case 'add': return this.add(a);
      case 'rm': return this.gitRm(a);
      case 'mv': return this.mv(a);
      case 'commit': return this.commit(a);
      case 'log': return this.log(a);
      case 'show': return this.show(a);
      case 'diff': return this.diff(a);
      case 'branch': return this.branch(a);
      case 'switch': return this.switchCmd(a);
      case 'checkout': return this.checkout(a);
      case 'restore': return this.restoreCmd(a);
      case 'merge': return this.merge(a);
      case 'rebase': return this.rebase(a);
      case 'cherry-pick': return this.cherryPick(a);
      case 'revert': return this.revert(a);
      case 'reset': return this.reset(a);
      case 'tag': return this.tag(a);
      case 'stash': return this.stashCmd(a);
      case 'reflog': return this.reflogCmd();
      case 'clean': return this.clean(a);
      case 'fetch': return this.fetch(a);
      case 'pull': return this.pull(a);
      case 'push': return this.push(a);
      case 'remote': return { ok: true, output: this.state.remote ? 'origin' : '' };
      case undefined: return { ok: false, output: 'usage: git <befehl> [<args>]' };
      default: return { ok: false, output: `git: '${sub}' wird in diesem Simulator nicht unterstützt.` };
    }
  }

  // ------------------------------------------------------------ Arbeitsbereich

  private status(): GitResult {
    const lines: string[] = [];
    const b = this.currentBranch();
    lines.push(b ? `Auf Branch ${b}` : `HEAD losgelöst bei ${this.headCommit()}`);
    const op = this.state.op;
    if (op?.kind === 'merge') lines.push('Merge läuft. Konflikte lösen und "git commit" ausführen (oder "git merge --abort").');
    if (op && op.kind !== 'merge') lines.push(`${op.kind} läuft. Weiter mit "git ${op.kind} --continue", abbrechen mit "--abort".`);
    if (this.state.pendingTodo) lines.push('Interaktiver Rebase wartet auf die Todo-Liste.');
    const head = this.headTree();
    const staged: string[] = [], unstaged: string[] = [];
    for (const p of new Set([...Object.keys(head), ...Object.keys(this.state.index)])) {
      if (head[p] !== this.state.index[p]) staged.push(`${!(p in head) ? 'neu' : !(p in this.state.index) ? 'gelöscht' : 'geändert'}: ${p}`);
    }
    for (const p of Object.keys(this.state.index)) {
      if (this.state.conflicts.includes(p)) continue;
      if (this.state.index[p] !== this.state.work[p]) unstaged.push(`${p in this.state.work ? 'geändert' : 'gelöscht'}: ${p}`);
    }
    if (this.state.conflicts.length) lines.push('Nicht zusammengeführte Pfade:', ...this.state.conflicts.map(p => `  beide geändert: ${p}`));
    if (staged.length) lines.push('Zum Commit vorgemerkt:', ...staged.sort().map(x => '  ' + x));
    if (unstaged.length) lines.push('Nicht vorgemerkt:', ...unstaged.sort().map(x => '  ' + x));
    const un = this.untrackedFiles();
    if (un.length) lines.push('Unversioniert:', ...un.map(x => '  ' + x));
    if (!staged.length && !unstaged.length && !un.length && !this.state.conflicts.length) lines.push('nichts zu committen, Arbeitsverzeichnis sauber');
    return { ok: true, output: lines.join('\n') };
  }

  private add(paths: string[]): GitResult {
    const all = paths.some(p => p === '.' || p === '-A' || p === '--all');
    const targets = all ? [...new Set([...Object.keys(this.state.work), ...Object.keys(this.state.index), ...this.state.conflicts])] : paths.filter(p => !p.startsWith('-'));
    if (!targets.length) return all ? { ok: true, output: '' } : { ok: false, output: 'Nichts angegeben, nichts hinzugefügt.' };
    for (const p of targets) {
      if (!(p in this.state.work) && !(p in this.state.index) && !this.state.conflicts.includes(p)) return { ok: false, output: `fatal: Pfad '${p}' existiert nicht` };
      if (this.state.conflicts.includes(p) && hasMarkers(this.state.work[p])) {
        return { ok: false, output: `${p} enthält noch Konfliktmarker (<<<<<<<). Bitte zuerst auflösen.` };
      }
    }
    for (const p of targets) {
      if (p in this.state.work) this.state.index[p] = this.state.work[p];
      else delete this.state.index[p];
      this.state.conflicts = this.state.conflicts.filter(c => c !== p);
    }
    return { ok: true, output: '' };
  }

  private gitRm(paths: string[]): GitResult {
    const cached = paths.includes('--cached');
    for (const p of paths.filter(x => !x.startsWith('-'))) {
      if (!(p in this.state.index) && !this.state.conflicts.includes(p)) return { ok: false, output: `fatal: Pfad '${p}' ist nicht versioniert` };
      delete this.state.index[p];
      if (!cached) delete this.state.work[p];
      this.state.conflicts = this.state.conflicts.filter(c => c !== p);
    }
    return { ok: true, output: '' };
  }

  private mv(a: string[]): GitResult {
    const [from, to] = a;
    if (!from || !to || !(from in this.state.index)) return { ok: false, output: 'fatal: Quelle ist nicht versioniert' };
    this.state.work[to] = this.state.work[from];
    this.state.index[to] = this.state.work[from];
    delete this.state.work[from];
    delete this.state.index[from];
    return { ok: true, output: '' };
  }

  private restoreCmd(a: string[]): GitResult {
    const staged = a.includes('--staged') || a.includes('-S');
    const worktree = a.includes('--worktree') || a.includes('-W') || !staged;
    const srcArg = a.find(x => x.startsWith('--source='));
    let src: string | null = null;
    const files: string[] = [];
    for (let i = 0; i < a.length; i++) {
      if (a[i] === '--source' || a[i] === '-s') { src = a[++i]; continue; }
      if (a[i].startsWith('-')) continue;
      files.push(a[i]);
    }
    if (srcArg) src = srcArg.slice(9);
    if (!files.length) return { ok: false, output: 'fatal: Bitte Pfade angeben' };
    const head = this.headTree();
    const srcTree = src ? this.state.commits[this.resolve(src)].tree : null;
    const all = files.includes('.') ? [...new Set([...Object.keys(this.state.work), ...Object.keys(this.state.index), ...Object.keys(head)])] : files;
    for (const f of all) {
      if (staged) {
        const from = srcTree ?? head;
        if (f in from) this.state.index[f] = from[f]; else delete this.state.index[f];
        // Der Index-Eintrag wird ersetzt: damit ist auch ein Konflikt auf diesem Pfad aufgelöst.
        this.state.conflicts = this.state.conflicts.filter(c => c !== f);
      }
      if (worktree) {
        const from = srcTree ?? this.state.index;
        if (f in from) this.state.work[f] = from[f]; else if (f in this.state.index || f in head) delete this.state.work[f];
        if (!(f in from) && !(f in head) && !(f in this.state.index) && files.includes('.')) continue;
      }
    }
    return { ok: true, output: '' };
  }

  private clean(a: string[]): GitResult {
    const short = a.filter(x => /^-[^-]/.test(x)).join('');
    const dryRun = short.includes('n') || a.includes('--dry-run');
    const force = short.includes('f') || a.includes('--force');
    const specs = a.filter(x => !x.startsWith('-'));
    const matches = (p: string) => specs.some(sp => sp === '.' || p === sp || p.startsWith(sp.replace(/\/?$/, '/'))
      || (sp.includes('*') && new RegExp('^' + sp.split('*').map(x => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$').test(p)));
    const un = this.untrackedFiles().filter(p => !specs.length || matches(p));
    if (dryRun) return { ok: true, output: un.map(p => `Würde ${p} entfernen`).join('\n') };
    if (!force) return { ok: false, output: 'fatal: clean.requireForce: bitte -f angeben (Vorschau mit -n)' };
    for (const p of un) delete this.state.work[p];
    return { ok: true, output: un.map(p => `Entferne ${p}`).join('\n') };
  }

  private isKnownPath(p: string): boolean {
    return p in this.state.work || p in this.state.index || p in this.headTree();
  }

  // ------------------------------------------------------------ Commit

  private commit(a: string[]): GitResult {
    let message: string | null = null;
    let amend = false, all = false, allowEmpty = false;
    let fixup: string | null = null;
    for (let i = 0; i < a.length; i++) {
      const x = a[i];
      if (x === '-m' || x === '--message') message = message === null ? a[++i] : message + '\n\n' + a[++i];
      else if (x.startsWith('-m') && x.length > 2) message = x.slice(2);
      else if (x === '-am' || x === '-a' || x === '--all') { all = true; if (x === '-am') message = a[++i]; }
      else if (x === '--amend') amend = true;
      else if (x === '--allow-empty') allowEmpty = true;
      else if (x === '--fixup') fixup = a[++i];
      else if (x.startsWith('--fixup=')) fixup = x.slice(8);
    }
    if (this.state.pendingTodo) return { ok: false, output: 'Ein interaktiver Rebase wartet auf die Todo-Liste.' };
    if (this.state.conflicts.length) return { ok: false, output: `error: Commit nicht möglich, ungelöste Konflikte in: ${this.state.conflicts.join(', ')}` };
    if (all) {
      for (const p of Object.keys(this.state.index)) {
        if (p in this.state.work) this.state.index[p] = this.state.work[p]; else delete this.state.index[p];
      }
    }
    const headId = this.headCommit();
    const op = this.state.op;
    if (fixup) {
      const target = this.resolve(fixup);
      message = 'fixup! ' + this.state.commits[target].message.split('\n')[0];
    }
    if (amend) {
      if (!headId) return { ok: false, output: 'fatal: Es gibt noch keinen Commit zum Ergänzen.' };
      const old = this.state.commits[headId];
      const msg = message ?? old.message;
      this.state.origHead = headId;
      const id = this.newCommit(old.parents, msg, this.state.index);
      this.moveHead(id, 'commit (amend): ' + msg.split('\n')[0]);
      return { ok: true, output: `[${this.currentBranch() ?? 'HEAD'} ${id}] ${msg.split('\n')[0]}` };
    }
    if (op?.kind === 'merge') {
      const msg = message ?? op.message;
      const id = this.newCommit([headId!, op.mergeHead], msg, this.state.index);
      this.state.op = null;
      this.moveHead(id, 'commit (merge): ' + msg);
      return { ok: true, output: `[${this.currentBranch() ?? 'HEAD'} ${id}] ${msg}` };
    }
    if (op && (op.kind === 'cherry-pick' || op.kind === 'revert' || op.kind === 'rebase') && op.current) {
      return this.sequencerContinue(message);
    }
    if (message === null) return { ok: false, output: 'Bitte eine Commit-Nachricht mit -m "..." angeben.' };
    const headTree = this.headTree();
    if (treesEqual(headTree, this.state.index) && !allowEmpty) {
      return { ok: false, output: 'nichts zu committen (vorher "git add" verwenden)' };
    }
    const id = this.newCommit(headId ? [headId] : [], message, this.state.index);
    this.moveHead(id, (headId ? 'commit: ' : 'commit (initial): ') + message.split('\n')[0]);
    return { ok: true, output: `[${this.currentBranch() ?? 'HEAD'} ${id}] ${message.split('\n')[0]}` };
  }

  // ------------------------------------------------------------ Anzeigen

  private log(a: string[]): GitResult {
    const allRefs = a.includes('--all');
    const revs = a.filter(x => !x.startsWith('-'));
    let starts: string[];
    let excl = new Set<string>();
    if (allRefs) starts = [...Object.values(this.state.branches), ...Object.values(this.state.tags), ...Object.values(this.state.tracking)];
    else if (revs.length && revs[0].includes('..')) {
      const [x, y] = revs[0].split('..');
      excl = this.ancestors(this.resolve(x || 'HEAD'));
      starts = [this.resolve(y || 'HEAD')];
    } else starts = revs.length ? revs.map(r => this.resolve(r)) : (this.headCommit() ? [this.headCommit()!] : []);
    const set = new Set<string>();
    for (const s of starts) for (const c of this.ancestors(s)) if (!excl.has(c)) set.add(c);
    const list = [...set].sort((x, y) => this.state.commits[y].seq - this.state.commits[x].seq);
    const lines = list.map(id => {
      const refs = this.refsAt(id);
      return `${id}${refs.length ? ' (' + refs.join(', ') + ')' : ''} ${this.state.commits[id].message.split('\n')[0]}`;
    });
    return { ok: true, output: lines.join('\n') || 'Noch keine Commits.' };
  }

  refsAt(id: string): string[] {
    const r: string[] = [];
    const h = this.state.head;
    if (h.kind === 'detached' && h.id === id) r.push('HEAD');
    for (const [n, c] of Object.entries(this.state.branches)) if (c === id) r.push(h.kind === 'branch' && h.name === n ? `HEAD -> ${n}` : n);
    for (const [n, c] of Object.entries(this.state.tracking)) if (c === id) r.push(`origin/${n}`);
    for (const [n, c] of Object.entries(this.state.tags)) if (c === id) r.push(`tag: ${n}`);
    return r;
  }

  private show(a: string[]): GitResult {
    const rev = a.find(x => !x.startsWith('-')) ?? 'HEAD';
    if (rev.includes(':')) {
      const [r, path] = rev.split(':');
      const t = this.state.commits[this.resolve(r || 'HEAD')].tree;
      if (!(path in t)) return { ok: false, output: `fatal: Pfad '${path}' existiert nicht in '${r}'` };
      return { ok: true, output: t[path] };
    }
    const id = this.resolve(rev);
    const c = this.state.commits[id];
    const parentTree = c.parents.length ? this.state.commits[c.parents[0]].tree : {};
    const lines = [`commit ${id}`, ...(c.parents.length > 1 ? [`Merge: ${c.parents.join(' ')}`] : []), '', '    ' + c.message.replace(/\n/g, '\n    '), ''];
    lines.push(...this.treeDiff(parentTree, c.tree));
    return { ok: true, output: lines.join('\n') };
  }

  private treeDiff(a: Tree, b: Tree): string[] {
    const out: string[] = [];
    for (const p of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) {
      if (a[p] === b[p]) continue;
      out.push(`--- ${p}`);
      if (a[p] !== undefined) out.push(...a[p].split('\n').map(l => '- ' + l));
      if (b[p] !== undefined) out.push(...b[p].split('\n').map(l => '+ ' + l));
    }
    return out;
  }

  private diff(a: string[]): GitResult {
    const staged = a.includes('--staged') || a.includes('--cached');
    const revs = a.filter(x => !x.startsWith('-'));
    if (revs.length === 2) return { ok: true, output: this.treeDiff(this.state.commits[this.resolve(revs[0])].tree, this.state.commits[this.resolve(revs[1])].tree).join('\n') };
    if (revs.length === 1 && revs[0].includes('..')) {
      const [x, y] = revs[0].split('..');
      return { ok: true, output: this.treeDiff(this.state.commits[this.resolve(x)].tree, this.state.commits[this.resolve(y || 'HEAD')].tree).join('\n') };
    }
    if (revs.length === 1) return { ok: true, output: this.treeDiff(this.state.commits[this.resolve(revs[0])].tree, this.state.work).join('\n') };
    if (staged) return { ok: true, output: this.treeDiff(this.headTree(), this.state.index).join('\n') };
    const tracked: Tree = {};
    for (const p of Object.keys(this.state.index)) if (p in this.state.work) tracked[p] = this.state.work[p];
    const idx: Tree = {};
    for (const p of Object.keys(this.state.index)) idx[p] = this.state.index[p];
    return { ok: true, output: this.treeDiff(idx, tracked).join('\n') };
  }

  private reflogCmd(): GitResult {
    return { ok: true, output: this.state.reflog.map((e, i) => `${e.id} HEAD@{${i}}: ${e.msg}`).join('\n') };
  }

  // ------------------------------------------------------------ Branches

  private branch(a: string[]): GitResult {
    const flags = a.filter(x => x.startsWith('-'));
    const names = a.filter(x => !x.startsWith('-'));
    const del = flags.find(f => f === '-d' || f === '-D' || f === '--delete');
    if (del) {
      const out: string[] = [];
      for (const n of names) {
        if (n.startsWith('origin/') && flags.includes('-r')) { delete this.state.tracking[n.slice(7)]; out.push(`Remote-Tracking-Branch ${n} entfernt`); continue; }
        if (!(n in this.state.branches)) return { ok: false, output: `error: Branch '${n}' nicht gefunden.` };
        if (this.currentBranch() === n) return { ok: false, output: `error: Der aktuelle Branch '${n}' kann nicht gelöscht werden.` };
        const tip = this.state.branches[n];
        const head = this.headCommit();
        const upstream = this.state.tracking[n];
        const merged = (head && this.isAncestor(tip, head)) || (upstream && this.isAncestor(tip, upstream));
        if (del !== '-D' && !merged) return { ok: false, output: `error: Branch '${n}' ist nicht vollständig gemergt. Mit 'git branch -D ${n}' trotzdem löschen.` };
        delete this.state.branches[n];
        out.push(`Branch ${n} gelöscht (war ${tip}).`);
      }
      return { ok: true, output: out.join('\n') };
    }
    if (flags.includes('-m') || flags.includes('-M')) {
      let [from, to] = names;
      if (names.length === 1) { to = from; from = this.currentBranch() ?? ''; }
      if (!(from in this.state.branches)) return { ok: false, output: `error: Branch '${from}' nicht gefunden.` };
      if (to in this.state.branches && !flags.includes('-M')) return { ok: false, output: `fatal: Branch '${to}' existiert bereits.` };
      this.state.branches[to] = this.state.branches[from];
      delete this.state.branches[from];
      if (this.currentBranch() === from) this.state.head = { kind: 'branch', name: to };
      return { ok: true, output: '' };
    }
    if (!names.length) {
      const cur = this.currentBranch();
      const list = Object.keys(this.state.branches).sort().map(n => (n === cur ? '* ' : '  ') + n);
      if (flags.includes('-a') || flags.includes('-r')) list.push(...Object.keys(this.state.tracking).sort().map(n => '  remotes/origin/' + n));
      return { ok: true, output: list.join('\n') };
    }
    const [name, start] = names;
    if (!validRefName(name)) return { ok: false, output: `fatal: '${name}' ist kein gültiger Branchname.` };
    const force = flags.includes('-f') || flags.includes('--force');
    if (name in this.state.branches && !force) return { ok: false, output: `fatal: Ein Branch namens '${name}' existiert bereits.` };
    if (force && this.currentBranch() === name) return { ok: false, output: `fatal: Der aktuelle Branch kann nicht mit -f verschoben werden.` };
    const id = start ? this.resolve(start) : this.headCommit();
    if (!id) return { ok: false, output: 'fatal: Noch kein Commit vorhanden.' };
    this.state.branches[name] = id;
    return { ok: true, output: '' };
  }

  private switchTo(target: Head, label: string, force = false): GitResult {
    const targetId = target.kind === 'branch' ? this.state.branches[target.name] : target.id;
    if (this.state.op || this.state.pendingTodo) return { ok: false, output: 'fatal: Zuerst den laufenden Vorgang abschliessen oder abbrechen.' };
    const head = this.headTree();
    const dest = targetId ? this.state.commits[targetId].tree : {};
    const newIndex: Tree = clone(dest);
    const newWork: Tree = clone(dest);
    if (!force) {
      for (const p of new Set([...Object.keys(head), ...Object.keys(this.state.index), ...Object.keys(this.state.work)])) {
        const localIdx = this.state.index[p] !== head[p];
        const untracked = !(p in head) && !(p in this.state.index);
        const localWork = this.state.work[p] !== this.state.index[p] && !untracked;
        if (untracked) {
          if (p in dest && dest[p] !== this.state.work[p]) return { ok: false, output: `error: Unversionierte Datei '${p}' würde überschrieben.` };
          newWork[p] = this.state.work[p];
          continue;
        }
        if (!localIdx && !localWork) continue;
        if (dest[p] !== head[p]) return { ok: false, output: `error: Lokale Änderungen an '${p}' würden überschrieben. Bitte committen oder stashen.` };
        if (p in this.state.index) newIndex[p] = this.state.index[p]; else delete newIndex[p];
        if (p in this.state.work) newWork[p] = this.state.work[p]; else delete newWork[p];
      }
    } else {
      for (const p of this.untrackedFiles()) newWork[p] = this.state.work[p];
    }
    const from = this.currentBranch() ?? this.headCommit() ?? '';
    this.state.head = target;
    this.state.index = newIndex;
    this.state.work = newWork;
    if (targetId) this.state.reflog.unshift({ id: targetId, msg: `checkout: moving from ${from} to ${label}` });
    return { ok: true, output: target.kind === 'branch' ? `Zu Branch '${target.name}' gewechselt` : `HEAD ist jetzt losgelöst bei ${targetId}` };
  }

  private lastBranch(): string | null {
    for (const e of this.state.reflog) {
      const m = /^checkout: moving from (\S+) to /.exec(e.msg);
      if (m) return m[1];
    }
    return null;
  }

  private switchCmd(a: string[]): GitResult {
    const flags = a.filter(x => x.startsWith('-') && x !== '-');
    const names = a.filter(x => !x.startsWith('-') || x === '-');
    const create = flags.find(f => f === '-c' || f === '-C' || f === '--create');
    if (flags.includes('--detach') || flags.includes('-d')) {
      const id = this.resolve(names[0] ?? 'HEAD');
      return this.switchTo({ kind: 'detached', id }, id);
    }
    if (create) {
      const [name, start] = names;
      if (!name) return { ok: false, output: 'fatal: Branchname fehlt' };
      if (name in this.state.branches && create !== '-C') return { ok: false, output: `fatal: Ein Branch namens '${name}' existiert bereits.` };
      if (!validRefName(name)) return { ok: false, output: `fatal: '${name}' ist kein gültiger Branchname.` };
      const id = start ? this.resolve(start) : this.headCommit();
      if (!id) return { ok: false, output: 'fatal: Noch kein Commit vorhanden.' };
      const before = this.snapshot();
      this.state.branches[name] = id;
      const r = this.switchTo({ kind: 'branch', name }, name);
      if (!r.ok) { this.restore(before); return r; }
      return { ok: true, output: `Zu neuem Branch '${name}' gewechselt` };
    }
    let name = names[0];
    if (!name) return { ok: false, output: 'fatal: Branchname fehlt' };
    if (name === '-') { name = this.lastBranch() ?? ''; }
    if (!(name in this.state.branches)) {
      if (name in this.state.tracking) {
        this.state.branches[name] = this.state.tracking[name];
        const r = this.switchTo({ kind: 'branch', name }, name);
        if (!r.ok) { delete this.state.branches[name]; return r; }
        return { ok: true, output: `Branch '${name}' folgt jetzt 'origin/${name}'.\n${r.output}` };
      }
      return { ok: false, output: `fatal: Branch '${name}' nicht gefunden. (Tipp: für Commits "git switch --detach <rev>")` };
    }
    return this.switchTo({ kind: 'branch', name }, name, flags.includes('-f') || flags.includes('--discard-changes'));
  }

  private checkout(a: string[]): GitResult {
    const dd = a.indexOf('--');
    const ours = a.includes('--ours'), theirs = a.includes('--theirs');
    if (ours || theirs) {
      const files = a.filter(x => !x.startsWith('-'));
      return this.takeSide(files, ours ? 'ours' : 'theirs');
    }
    if (dd >= 0) {
      const rev = a.slice(0, dd).find(x => !x.startsWith('-'));
      const files = a.slice(dd + 1);
      const src = rev ? this.state.commits[this.resolve(rev)].tree : this.state.index;
      for (const f of files) {
        if (!(f in src)) return { ok: false, output: `error: Pfad '${f}' nicht gefunden` };
        this.state.work[f] = src[f];
        if (rev) this.state.index[f] = src[f];
      }
      return { ok: true, output: '' };
    }
    const flags = a.filter(x => x.startsWith('-') && x !== '-');
    const names = a.filter(x => !x.startsWith('-') || x === '-');
    const create = flags.find(f => f === '-b' || f === '-B');
    if (create) return this.switchCmd([create === '-b' ? '-c' : '-C', ...names]);
    const [target, ...paths] = names;
    if (!target) return { ok: false, output: 'fatal: Ziel fehlt' };
    if (paths.length) return this.checkout([target, '--', ...paths]);
    if (target === '-' || target in this.state.branches || (target in this.state.tracking && !target.startsWith('origin/'))) {
      return this.switchCmd([target, ...(flags.includes('-f') ? ['-f'] : [])]);
    }
    const id = this.tryResolve(target);
    if (id) {
      const r = this.switchTo({ kind: 'detached', id }, target, flags.includes('-f'));
      if (r.ok) r.output = `Hinweis: Wechsel zu '${target}'. Du bist im Zustand 'losgelöster HEAD'.\n` + r.output;
      return r;
    }
    if (target in this.state.work || target in this.state.index) return this.checkout(['--', target]);
    return { ok: false, output: `error: '${target}' passt zu keinem Branch, Commit oder Pfad.` };
  }

  private takeSide(files: string[], side: 'ours' | 'theirs'): GitResult {
    const op = this.state.op;
    if (!op) return { ok: false, output: 'error: Kein Merge-Vorgang mit Konflikten.' };
    const sides = this.conflictSides();
    if (!sides) return { ok: false, output: 'error: Keine Konfliktseiten bekannt.' };
    for (const f of files) {
      if (!this.state.conflicts.includes(f)) return { ok: false, output: `error: Pfad '${f}' hat keinen Konflikt.` };
      const v = sides[side][f];
      if (v === undefined) delete this.state.work[f]; else this.state.work[f] = v;
    }
    return { ok: true, output: '' };
  }

  /** Liefert die beiden Seiten eines laufenden Konflikts (fuer --ours/--theirs). */
  private conflictSides(): { ours: Tree; theirs: Tree } | null {
    const op = this.state.op;
    if (!op) return null;
    const ours = this.headTree();
    if (op.kind === 'merge') return { ours, theirs: this.state.commits[op.mergeHead].tree };
    if (!op.current) return null;
    const c = this.state.commits[op.current.commit];
    if (op.kind === 'revert') {
      const parent = c.parents[(op.mainline ?? 1) - 1];
      return { ours, theirs: parent ? this.state.commits[parent].tree : {} };
    }
    return { ours, theirs: c.tree };
  }

  // ------------------------------------------------------------ Merge

  private merge(a: string[]): GitResult {
    if (a.includes('--abort')) {
      if (this.state.op?.kind !== 'merge') return { ok: false, output: 'fatal: Kein Merge im Gange.' };
      const orig = this.state.op.origHead;
      this.state.op = null;
      this.checkoutTree(this.state.commits[orig].tree);
      this.state.conflicts = [];
      return { ok: true, output: 'Merge abgebrochen.' };
    }
    if (a.includes('--continue')) return this.commit([]);
    if (this.state.op) return { ok: false, output: 'fatal: Es läuft bereits ein Vorgang. Zuerst abschliessen.' };
    let message: string | null = null;
    let favor: 'ours' | 'theirs' | undefined;
    let strategyOurs = false;
    const revs: string[] = [];
    for (let i = 0; i < a.length; i++) {
      const x = a[i];
      if (x === '-m') message = a[++i];
      else if (x === '-X') favor = a[++i] as 'ours' | 'theirs';
      else if (x.startsWith('-X')) favor = x.slice(2) as 'ours' | 'theirs';
      else if (x === '-s' || x === '--strategy') strategyOurs = a[++i] === 'ours';
      else if (x.startsWith('--strategy=')) strategyOurs = x.slice(11) === 'ours';
      else if (!x.startsWith('-')) revs.push(x);
    }
    const noFf = a.includes('--no-ff'), ffOnly = a.includes('--ff-only'), squash = a.includes('--squash');
    if (!revs.length) return { ok: false, output: 'fatal: Was soll gemergt werden?' };
    const theirsRev = revs[0];
    const theirs = this.resolve(theirsRev);
    const ours = this.headCommit();
    if (!ours) return { ok: false, output: 'fatal: Noch kein Commit vorhanden.' };
    if (!this.isClean()) return { ok: false, output: 'error: Lokale Änderungen vorhanden. Bitte committen oder stashen.' };
    if (this.isAncestor(theirs, ours)) return { ok: true, output: 'Bereits aktuell.' };
    this.state.origHead = ours;
    const label = theirsRev;
    const defaultMsg = message ?? defaultMergeMessage(label, this.currentBranch());
    if (this.isAncestor(ours, theirs) && !noFf && !squash) {
      this.moveHead(theirs, `merge ${label}: Fast-forward`);
      this.checkoutTree(this.state.commits[theirs].tree);
      return { ok: true, output: `Aktualisiere ${ours}..${theirs}\nFast-forward` };
    }
    if (ffOnly) return { ok: false, output: 'fatal: Nicht möglich als Fast-Forward. Abbruch.' };
    const base = this.mergeBase(ours, theirs);
    const baseTree = base ? this.state.commits[base].tree : {};
    const result = strategyOurs ? { tree: this.headTree(), conflicts: [] } : mergeTrees(baseTree, this.headTree(), this.state.commits[theirs].tree, 'HEAD', label, favor);
    if (squash) {
      this.state.index = {};
      for (const [p, v] of Object.entries(result.tree)) if (!result.conflicts.includes(p)) this.state.index[p] = v;
      for (const p of result.conflicts) if (p in this.headTree()) this.state.index[p] = this.headTree()[p];
      this.state.work = { ...result.tree, ...Object.fromEntries(this.untrackedFiles().map(p => [p, this.state.work[p]])) };
      this.state.conflicts = result.conflicts;
      return { ok: true, output: result.conflicts.length ? `Konflikt in ${result.conflicts.join(', ')}. Squash-Merge: Konflikte lösen, dann committen.` : 'Squash-Commit -- HEAD wird nicht aktualisiert. Jetzt "git commit -m ..." ausführen.' };
    }
    if (result.conflicts.length) {
      this.state.op = { kind: 'merge', mergeHead: theirs, message: defaultMsg, origHead: ours };
      this.applyConflictResult(result);
      return { ok: false, output: result.conflicts.map(p => `KONFLIKT (Inhalt): Merge-Konflikt in ${p}`).join('\n') + '\nAutomatischer Merge fehlgeschlagen; Konflikte beheben und Ergebnis committen.' };
    }
    const id = this.newCommit([ours, theirs], defaultMsg, result.tree);
    this.moveHead(id, `merge ${label}: Merge made by the 'ort' strategy.`);
    this.checkoutTree(result.tree);
    return { ok: true, output: `Merge mit der Strategie 'ort' erstellt: ${id}` };
  }

  private applyConflictResult(result: MergeTreeResult): void {
    const untracked = this.untrackedFiles();
    const head = this.headTree();
    const idx: Tree = {};
    for (const [p, v] of Object.entries(result.tree)) if (!result.conflicts.includes(p)) idx[p] = v;
    for (const p of result.conflicts) if (p in head) idx[p] = head[p];
    const work: Tree = clone(result.tree);
    for (const p of untracked) work[p] = this.state.work[p];
    this.state.index = idx;
    this.state.work = work;
    this.state.conflicts = [...result.conflicts];
  }

  // ------------------------------------------------------------ Sequencer (rebase, cherry-pick, revert)

  private patchId(id: string): string {
    const c = this.state.commits[id];
    const p = c.parents.length ? this.state.commits[c.parents[0]].tree : {};
    const parts: string[] = [];
    for (const f of [...new Set([...Object.keys(p), ...Object.keys(c.tree)])].sort()) {
      if (p[f] !== c.tree[f]) parts.push(`${f}\u0000${p[f] ?? '\u0002'}\u0000${c.tree[f] ?? '\u0002'}`);
    }
    return parts.join('\u0001');
  }

  /** Wendet einen Commit (oder dessen Umkehrung) auf HEAD an. Liefert die Konfliktliste. */
  private applyStep(item: TodoItem, op: SequencerOp): { conflicts: string[]; empty: boolean } {
    const c = this.state.commits[item.commit];
    let base: Tree, theirs: Tree;
    if (op.kind === 'revert') {
      base = c.tree;
      const parent = c.parents[(op.mainline ?? 1) - 1];
      theirs = parent ? this.state.commits[parent].tree : {};
    } else {
      const parent = c.parents[(op.mainline ?? 1) - 1];
      base = parent ? this.state.commits[parent].tree : {};
      theirs = c.tree;
    }
    const label = `${c.id} (${c.message.split('\n')[0]})`;
    const r = mergeTrees(base, this.headTree(), theirs, 'HEAD', label);
    if (r.conflicts.length) {
      this.applyConflictResult(r);
      return { conflicts: r.conflicts, empty: false };
    }
    const empty = treesEqual(r.tree, this.headTree());
    this.checkoutTree(r.tree);
    return { conflicts: [], empty };
  }

  private stepMessage(item: TodoItem, op: SequencerOp): string {
    const c = this.state.commits[item.commit];
    if (op.kind === 'revert') {
      return revertMessage(c, op.mainline);
    }
    return item.message ?? c.message;
  }

  /** Erstellt den Commit fuer einen erfolgreich angewendeten Schritt. */
  private commitStep(item: TodoItem, op: SequencerOp, overrideMessage: string | null): void {
    const head = this.headCommit()!;
    let msg = overrideMessage ?? this.stepMessage(item, op);
    if (item.action === 'squash' || item.action === 'fixup') {
      const prev = this.state.commits[head];
      if (overrideMessage === null) {
        msg = item.action === 'fixup' ? (op.pendingMessage ?? prev.message) : (item.message ?? `${op.pendingMessage ?? prev.message}\n\n${this.state.commits[item.commit].message}`);
        if (item.action === 'fixup' && item.message) msg = item.message;
      }
      const id = this.newCommit(prev.parents, msg, this.state.index);
      this.moveHead(id, `rebase (${item.action}): ${msg.split('\n')[0]}`);
      op.pendingMessage = msg;
      return;
    }
    const id = this.newCommit([head], msg, this.state.index);
    this.moveHead(id, `${op.kind} (${item.action}): ${msg.split('\n')[0]}`);
    op.pendingMessage = msg;
  }

  private runSequencer(): GitResult {
    const op = this.state.op as SequencerOp;
    const out: string[] = [];
    while (op.todo.length) {
      const item = op.todo.shift()!;
      if (item.action === 'drop') continue;
      op.current = item;
      // Patch bereits im Ziel? (nur rebase, nur pick)
      const before = this.headCommit()!;
      if (op.kind === 'rebase' && item.action === 'pick' && !item.message) {
        const c = this.state.commits[item.commit];
        if (c.parents[0] === before) {
          // Fast-forward: Commit unveraendert uebernehmen
          this.moveHead(c.id, `rebase (pick): ${c.message.split('\n')[0]}`);
          this.checkoutTree(c.tree);
          op.pendingMessage = c.message;
          op.current = null;
          continue;
        }
      }
      const { conflicts, empty } = this.applyStep(item, op);
      if (conflicts.length) {
        out.push(...conflicts.map(p => `KONFLIKT (Inhalt): Merge-Konflikt in ${p}`));
        out.push(`Konnte ${this.label(item.commit)} nicht anwenden.`);
        out.push(`Konflikte lösen, "git add <datei>" und dann "git ${op.kind} --continue". Oder "--skip"/"--abort".`);
        return { ok: false, output: out.join('\n') };
      }
      if (empty && item.action !== 'squash' && item.action !== 'fixup') {
        if (op.kind === 'rebase') { out.push(`Überspringe ${this.label(item.commit)} (Änderung bereits vorhanden)`); op.current = null; continue; }
        if (op.kind === 'cherry-pick') {
          out.push(`Der Cherry-Pick von ${this.label(item.commit)} ist leer (Änderung bereits vorhanden) und wurde übersprungen.`);
          op.current = null; continue;
        }
      }
      this.commitStep(item, op, null);
      op.current = null;
      if (item.action === 'edit') {
        op.stoppedForEdit = true;
        out.push(`Angehalten bei ${this.label(this.headCommit()!)}. Jetzt ändern, "git commit --amend" und dann "git rebase --continue".`);
        return { ok: true, output: out.join('\n') };
      }
    }
    return this.finishSequencer(out);
  }

  private finishSequencer(out: string[]): GitResult {
    const op = this.state.op as SequencerOp;
    if (op.kind === 'rebase' && op.branch) {
      const tip = this.headCommit()!;
      this.state.branches[op.branch] = tip;
      this.state.head = { kind: 'branch', name: op.branch };
      this.state.reflog.unshift({ id: tip, msg: `rebase (finish): returning to refs/heads/${op.branch}` });
      out.push(`Erfolgreich rebased und refs/heads/${op.branch} aktualisiert.`);
    } else if (op.kind === 'rebase') {
      out.push('Rebase abgeschlossen (losgelöster HEAD).');
    } else {
      out.push(`${op.kind === 'revert' ? 'Revert' : 'Cherry-Pick'} abgeschlossen.`);
    }
    this.state.op = null;
    return { ok: true, output: out.join('\n').trim() };
  }

  private sequencerContinue(message: string | null = null): GitResult {
    const op = this.state.op;
    if (!op || op.kind === 'merge') return { ok: false, output: 'fatal: Kein Rebase/Cherry-Pick/Revert im Gange.' };
    if (this.state.conflicts.length) return { ok: false, output: `error: Noch ungelöste Konflikte: ${this.state.conflicts.join(', ')}. Dateien bereinigen und "git add".` };
    if (op.stoppedForEdit && !op.current) {
      op.stoppedForEdit = false;
      if (!treesEqual(this.state.index, this.headTree())) {
        const head = this.headCommit()!;
        const id = this.newCommit([head], message ?? this.state.commits[head].message, this.state.index);
        this.moveHead(id, 'rebase (continue)');
      }
      return this.runSequencer();
    }
    if (op.current) {
      const item = op.current;
      if (treesEqual(this.state.index, this.headTree()) && item.action !== 'squash' && item.action !== 'fixup') {
        if (op.kind === 'rebase') { op.current = null; return this.runSequencer(); }
        return { ok: false, output: 'Der Commit ist nach der Konfliktlösung leer. "git ' + op.kind + ' --skip" verwenden.' };
      }
      this.commitStep(item, op, message);
      op.current = null;
      if (item.action === 'edit') { op.stoppedForEdit = true; return { ok: true, output: 'Angehalten für edit. "git commit --amend", dann "git rebase --continue".' }; }
    }
    return this.runSequencer();
  }

  private sequencerAbort(kind: string): GitResult {
    const op = this.state.op;
    if (this.state.pendingTodo && kind === 'rebase') { this.state.pendingTodo = null; return { ok: true, output: 'Rebase abgebrochen.' }; }
    if (!op || op.kind !== kind) return { ok: false, output: `fatal: Kein ${kind} im Gange.` };
    const s = op as SequencerOp;
    this.state.op = null;
    this.state.head = s.origHeadRef;
    if (s.origHeadRef.kind === 'branch') this.state.branches[s.origHeadRef.name] = s.origHead;
    this.checkoutTree(this.state.commits[s.origHead].tree);
    this.state.conflicts = [];
    this.state.reflog.unshift({ id: s.origHead, msg: `${kind} (abort)` });
    return { ok: true, output: `${kind} abgebrochen, zurück auf ${s.origHead}.` };
  }

  private sequencerSkip(kind: string): GitResult {
    const op = this.state.op;
    if (!op || op.kind !== kind) return { ok: false, output: `fatal: Kein ${kind} im Gange.` };
    this.checkoutTree(this.headTree());
    this.state.conflicts = [];
    (op as SequencerOp).current = null;
    return this.runSequencer();
  }

  private rebase(a: string[]): GitResult {
    if (a.includes('--continue')) {
      if (this.state.op?.kind !== 'rebase') return { ok: false, output: 'fatal: Kein Rebase im Gange.' };
      return this.sequencerContinue();
    }
    if (a.includes('--abort')) return this.sequencerAbort('rebase');
    if (a.includes('--skip')) return this.sequencerSkip('rebase');
    if (this.state.op || this.state.pendingTodo) return { ok: false, output: 'fatal: Es läuft bereits ein Vorgang.' };
    let onto: string | null = null;
    const interactive = a.includes('-i') || a.includes('--interactive');
    const autosquash = a.includes('--autosquash');
    const root = a.includes('--root');
    const pos: string[] = [];
    for (let i = 0; i < a.length; i++) {
      if (a[i] === '--onto') onto = a[++i];
      else if (a[i].startsWith('--onto=')) onto = a[i].slice(7);
      else if (!a[i].startsWith('-')) pos.push(a[i]);
    }
    let branch: string | null = this.currentBranch();
    if (pos.length >= 2) {
      const sw = this.switchCmd([pos[1]]);
      if (!sw.ok) return sw;
      branch = this.currentBranch();
    }
    if (!this.isClean()) return { ok: false, output: 'error: Rebase nicht möglich: Es gibt nicht committete Änderungen. Bitte committen oder stashen.' };
    const tip = this.headCommit();
    if (!tip) return { ok: false, output: 'fatal: Noch kein Commit.' };
    let upstreamRev = pos[0];
    if (!upstreamRev && !root) {
      if (branch && branch in this.state.tracking) upstreamRev = 'origin/' + branch;
      else return { ok: false, output: 'fatal: Bitte Basis angeben, z. B. "git rebase main".' };
    }
    const upstream = root ? null : this.resolve(upstreamRev);
    const ontoId = onto ? this.resolve(onto) : upstream;
    let commits = this.range(upstream, tip).filter(c => this.state.commits[c].parents.length < 2);
    // Patches, die schon im Ziel sind, ueberspringen
    if (ontoId && !interactive) {
      const mb = this.mergeBase(ontoId, tip);
      const existing = new Set(this.range(mb, ontoId).map(c => this.patchId(c)));
      commits = commits.filter(c => !existing.has(this.patchId(c)));
    }
    const origHeadRef = clone(this.state.head);
    this.state.origHead = tip;
    if (interactive) {
      let items = commits.map(c => ({ action: 'pick', commit: c }));
      if (autosquash) items = autosquashOrder(items, this.state.commits);
      const lines = items.map(i => `${i.action} ${i.commit} ${this.state.commits[i.commit].message.split('\n')[0]}`);
      this.state.pendingTodo = { base: ontoId ?? '', branch, origHead: tip, origHeadRef, lines };
      return { ok: true, output: 'Interaktiver Rebase: Todo-Liste bearbeiten und bestätigen.', todo: lines };
    }
    if (ontoId && commits.length === 0 && this.isAncestor(ontoId, tip) && !onto) return { ok: true, output: `Aktueller Branch ${branch ?? 'HEAD'} ist auf dem neuesten Stand.` };
    return this.startRebase(ontoId, branch, tip, origHeadRef, commits.map(c => ({ action: 'pick', commit: c })));
  }

  private startRebase(ontoId: string | null, branch: string | null, tip: string, origHeadRef: Head, todo: TodoItem[]): GitResult {
    this.state.op = { kind: 'rebase', branch, origHead: tip, origHeadRef, todo, current: null };
    if (ontoId) {
      this.state.head = { kind: 'detached', id: ontoId };
      this.checkoutTree(this.state.commits[ontoId].tree);
      this.state.reflog.unshift({ id: ontoId, msg: `rebase (start): checkout ${ontoId}` });
    } else {
      // --root: erster Commit wird neu als Wurzel geschrieben
      const first = todo.find(t => t.action !== 'drop');
      if (!first) return { ok: false, output: 'Nichts zu tun.' };
      const c = this.state.commits[first.commit];
      const op = this.state.op as SequencerOp;
      op.todo = todo.slice(todo.indexOf(first) + 1);
      const id = this.newCommit([], first.message ?? c.message, c.tree);
      this.state.head = { kind: 'detached', id };
      this.checkoutTree(c.tree);
      op.pendingMessage = first.message ?? c.message;
      if (first.action === 'edit') { op.stoppedForEdit = true; return { ok: true, output: 'Angehalten beim Wurzel-Commit.' }; }
    }
    return this.runSequencer();
  }

  /** Nimmt die bearbeitete Todo-Liste eines interaktiven Rebase entgegen. */
  submitTodo(text: string | string[]): GitResult {
    const p = this.state.pendingTodo;
    if (!p) return { ok: false, output: 'Es wartet keine Todo-Liste.' };
    const lines = (Array.isArray(text) ? text : text.split('\n')).map(l => l.trim()).filter(l => l && !l.startsWith('#'));
    const original = p.lines.map(l => l.split(' ')[1]);
    const todo: TodoItem[] = [];
    const ACTIONS: Record<string, TodoItem['action']> = { p: 'pick', pick: 'pick', r: 'reword', reword: 'reword', s: 'squash', squash: 'squash', f: 'fixup', fixup: 'fixup', d: 'drop', drop: 'drop', e: 'edit', edit: 'edit' };
    for (const line of lines) {
      const m = /^(\S+)\s+(.*)$/.exec(line);
      if (!m || !ACTIONS[m[1]]) return { ok: false, output: `Ungültige Zeile: "${line}". Erlaubt: pick, reword, edit, squash, fixup, drop.` };
      const action = ACTIONS[m[1]];
      let rest = m[2];
      let newMsg: string | undefined;
      const arrow = rest.indexOf('->');
      if (arrow >= 0) { newMsg = rest.slice(arrow + 2).trim().replace(/\\n/g, '\n'); rest = rest.slice(0, arrow).trim(); }
      const first = rest.split(/\s+/)[0];
      let commit = original.find(c => /^[0-9a-f]{4,}$/.test(first) && c.startsWith(first));
      if (!commit) {
        const hits = original.filter(c => this.state.commits[c].message.split('\n')[0] === rest);
        if (hits.length === 1) commit = hits[0];
      }
      if (!commit) return { ok: false, output: `Commit in Zeile "${line}" nicht gefunden.` };
      if (action === 'reword' && !newMsg) return { ok: false, output: `reword braucht eine neue Nachricht: "reword ${first} -> Neue Nachricht".` };
      todo.push({ action, commit, message: newMsg });
    }
    if (todo.length && (todo[0].action === 'squash' || todo[0].action === 'fixup')) return { ok: false, output: 'Der erste Eintrag darf kein squash/fixup sein.' };
    if (!todo.length) todo.push(...original.map(c => ({ action: 'drop' as const, commit: c })));
    this.state.pendingTodo = null;
    return this.startRebase(p.base || null, p.branch, p.origHead, p.origHeadRef, todo.map(t => t.action === 'reword' ? { ...t, action: 'pick' as const } : t));
  }

  private cherryPick(a: string[]): GitResult {
    if (a.includes('--continue')) {
      if (this.state.op?.kind !== 'cherry-pick') return { ok: false, output: 'fatal: Kein Cherry-Pick im Gange.' };
      return this.sequencerContinue();
    }
    if (a.includes('--abort')) return this.sequencerAbort('cherry-pick');
    if (a.includes('--skip')) return this.sequencerSkip('cherry-pick');
    if (this.state.op) return { ok: false, output: 'fatal: Es läuft bereits ein Vorgang.' };
    if (!this.isClean()) return { ok: false, output: 'error: Lokale Änderungen vorhanden. Bitte committen oder stashen.' };
    let mainline: number | undefined;
    const revs: string[] = [];
    for (let i = 0; i < a.length; i++) {
      if (a[i] === '-m' || a[i] === '--mainline') mainline = Number(a[++i]);
      else if (!a[i].startsWith('-')) revs.push(a[i]);
    }
    const ids: string[] = [];
    for (const r of revs) {
      if (r.includes('..')) {
        const inclusive = r.includes('^..');
        const [x, y] = r.split(inclusive ? '^..' : '..');
        const from = inclusive ? this.state.commits[this.resolve(x)].parents[0] ?? null : this.resolve(x);
        ids.push(...this.range(from, this.resolve(y || 'HEAD')).filter(c => this.state.commits[c].parents.length < 2));
      } else ids.push(this.resolve(r));
    }
    if (!ids.length) return { ok: false, output: 'fatal: Keine Commits angegeben.' };
    for (const id of ids) if (this.state.commits[id].parents.length > 1 && !mainline) return { ok: false, output: `error: Commit ${id} ist ein Merge, aber keine Option -m angegeben.` };
    const tip = this.headCommit()!;
    this.state.origHead = tip;
    this.state.op = { kind: 'cherry-pick', branch: null, origHead: tip, origHeadRef: clone(this.state.head), todo: ids.map(c => ({ action: 'pick', commit: c })), current: null, mainline };
    return this.runSequencer();
  }

  private revert(a: string[]): GitResult {
    if (a.includes('--continue')) {
      if (this.state.op?.kind !== 'revert') return { ok: false, output: 'fatal: Kein Revert im Gange.' };
      return this.sequencerContinue();
    }
    if (a.includes('--abort')) return this.sequencerAbort('revert');
    if (a.includes('--skip')) return this.sequencerSkip('revert');
    if (this.state.op) return { ok: false, output: 'fatal: Es läuft bereits ein Vorgang.' };
    if (!this.isClean()) return { ok: false, output: 'error: Lokale Änderungen vorhanden. Bitte committen oder stashen.' };
    let mainline: number | undefined;
    const revs: string[] = [];
    for (let i = 0; i < a.length; i++) {
      if (a[i] === '-m' || a[i] === '--mainline') mainline = Number(a[++i]);
      else if (!a[i].startsWith('-')) revs.push(a[i]);
    }
    const ids: string[] = [];
    for (const r of revs) {
      if (r.includes('..')) {
        const [x, y] = r.split('..');
        ids.push(...this.range(this.resolve(x), this.resolve(y || 'HEAD')).reverse());
      } else ids.push(this.resolve(r));
    }
    if (!ids.length) return { ok: false, output: 'fatal: Keine Commits angegeben.' };
    for (const id of ids) if (this.state.commits[id].parents.length > 1 && !mainline) return { ok: false, output: `error: Commit ${id} ist ein Merge, aber keine Option -m angegeben.` };
    const tip = this.headCommit()!;
    this.state.op = { kind: 'revert', branch: null, origHead: tip, origHeadRef: clone(this.state.head), todo: ids.map(c => ({ action: 'pick', commit: c })), current: null, mainline };
    return this.runSequencer();
  }

  // ------------------------------------------------------------ Reset

  private reset(a: string[]): GitResult {
    const mode = a.includes('--hard') ? 'hard' : a.includes('--soft') ? 'soft' : 'mixed';
    const dd = a.indexOf('--');
    const before = (dd >= 0 ? a.slice(0, dd) : a).filter(x => !x.startsWith('-'));
    const after = dd >= 0 ? a.slice(dd + 1) : [];
    // git reset [<tree-ish>] [--] <pfad>…: Revision optional, Pfade danach
    let rev: string | null = null;
    let paths: string[];
    if (dd >= 0) {
      if (before.length > 1) return { ok: false, output: 'fatal: Vor "--" ist höchstens eine Revision erlaubt.' };
      rev = before[0] ?? null;
      paths = after;
    } else if (before.length && this.tryResolve(before[0]) && (before.length > 1 || !this.isKnownPath(before[0]))) {
      rev = before[0];
      paths = before.slice(1);
    } else {
      paths = before;
    }
    if (paths.length) {
      if (mode !== 'mixed') return { ok: false, output: `fatal: --${mode} geht nicht zusammen mit Pfaden.` };
      const tree = rev ? this.state.commits[this.resolve(rev)].tree : this.headTree();
      for (const f of paths) {
        if (!(f in tree) && !(f in this.state.index)) return { ok: false, output: `fatal: Pfad '${f}' ist unbekannt.` };
      }
      for (const f of paths) { if (f in tree) this.state.index[f] = tree[f]; else delete this.state.index[f]; }
      return { ok: true, output: '' };
    }
    const target = this.resolve(rev ?? 'HEAD');
    const pos = rev ? [rev] : [];
    const old = this.headCommit();
    this.state.origHead = old;
    if (this.state.op?.kind === 'merge' && mode !== 'soft') { this.state.op = null; }
    const conflicted = this.state.conflicts;
    this.state.conflicts = [];
    this.moveHead(target, `reset: moving to ${pos[0] ?? 'HEAD'}`);
    const tree = this.state.commits[target].tree;
    if (mode === 'mixed') this.state.index = clone(tree);
    if (mode === 'hard') {
      const oldHead = old ? this.state.commits[old].tree : {};
      const untracked = Object.keys(this.state.work).filter(p => !(p in this.state.index) && !(p in oldHead) && !conflicted.includes(p));
      this.state.index = clone(tree);
      const work = clone(tree);
      for (const p of untracked) work[p] = this.state.work[p];
      this.state.work = work;
      return { ok: true, output: `HEAD ist jetzt bei ${this.label(target)}` };
    }
    return { ok: true, output: '' };
  }

  // ------------------------------------------------------------ Tags

  private tag(a: string[]): GitResult {
    if (a.includes('-d') || a.includes('--delete')) {
      for (const n of a.filter(x => !x.startsWith('-'))) {
        if (!(n in this.state.tags)) return { ok: false, output: `error: Tag '${n}' nicht gefunden.` };
        delete this.state.tags[n];
      }
      return { ok: true, output: '' };
    }
    const pos: string[] = [];
    let force = false;
    for (let i = 0; i < a.length; i++) {
      if (a[i] === '-m') { i++; continue; }
      if (a[i] === '-f') { force = true; continue; }
      if (a[i].startsWith('-')) continue;
      pos.push(a[i]);
    }
    if (!pos.length) return { ok: true, output: Object.keys(this.state.tags).sort().join('\n') };
    const [name, rev] = pos;
    if (name in this.state.tags && !force) return { ok: false, output: `fatal: Tag '${name}' existiert bereits.` };
    this.state.tags[name] = this.resolve(rev ?? 'HEAD');
    return { ok: true, output: '' };
  }

  // ------------------------------------------------------------ Stash

  private stashCmd(a: string[]): GitResult {
    const sub = a[0] && !a[0].startsWith('-') ? a[0] : 'push';
    const rest = a[0] && !a[0].startsWith('-') ? a.slice(1) : a;
    const ref = rest.find(x => /^stash@\{\d+\}$/.test(x) || /^\d+$/.test(x));
    const n = ref ? Number(/\d+/.exec(ref)![0]) : 0;
    switch (sub) {
      case 'push': case 'save': {
        let message = '';
        const mi = rest.indexOf('-m');
        if (mi >= 0) message = rest[mi + 1];
        if (sub === 'save' && rest.length && mi < 0) message = rest.join(' ');
        const includeUntracked = rest.includes('-u') || rest.includes('--include-untracked');
        const head = this.headTree();
        const untracked = this.untrackedFiles();
        const work: Tree = {};
        for (const [p, v] of Object.entries(this.state.work)) if (includeUntracked || !untracked.includes(p)) work[p] = v;
        if (treesEqual(head, this.state.index) && treesEqual(head, work)) return { ok: false, output: 'Keine lokalen Änderungen zum Speichern.' };
        const headId = this.headCommit()!;
        const msg = message || `WIP on ${this.currentBranch() ?? 'HEAD'}: ${this.label(headId)}`;
        this.state.stash.unshift({ message: msg, base: headId, index: clone(this.state.index), work });
        const keep: Tree = clone(head);
        if (!includeUntracked) for (const p of untracked) keep[p] = this.state.work[p];
        this.state.index = clone(head);
        this.state.work = keep;
        return { ok: true, output: `Arbeitsverzeichnis und Index gespeichert: ${msg}` };
      }
      case 'list': return { ok: true, output: this.state.stash.map((s, i) => `stash@{${i}}: ${s.message}`).join('\n') };
      case 'show': {
        const s = this.state.stash[n];
        if (!s) return { ok: false, output: 'Kein Stash-Eintrag.' };
        return { ok: true, output: this.treeDiff(this.state.commits[s.base].tree, s.work).join('\n') };
      }
      case 'drop': {
        if (!this.state.stash[n]) return { ok: false, output: 'Kein Stash-Eintrag.' };
        this.state.stash.splice(n, 1);
        return { ok: true, output: `stash@{${n}} verworfen` };
      }
      case 'clear': this.state.stash = []; return { ok: true, output: '' };
      case 'pop': case 'apply': {
        const s = this.state.stash[n];
        if (!s) return { ok: false, output: 'Kein Stash-Eintrag.' };
        const base = this.state.commits[s.base].tree;
        const r = mergeTrees(base, this.state.work, s.work, 'Updated upstream', 'Stashed changes');
        const head = this.headTree();
        const restoreIndex = rest.includes('--index');
        if (r.conflicts.length) {
          this.state.work = r.tree;
          this.state.conflicts = r.conflicts;
          return { ok: false, output: `KONFLIKT beim Anwenden des Stash in ${r.conflicts.join(', ')}. Der Stash bleibt erhalten.` };
        }
        this.state.work = r.tree;
        if (restoreIndex) {
          const ri = mergeTrees(base, this.state.index, s.index, 'HEAD', 'stash');
          this.state.index = ri.tree;
        } else {
          for (const p of Object.keys(s.index)) if (!(p in base) && !(p in head)) this.state.index[p] = s.index[p];
        }
        if (sub === 'pop') this.state.stash.splice(n, 1);
        return { ok: true, output: sub === 'pop' ? `stash@{${n}} angewendet und verworfen` : `stash@{${n}} angewendet` };
      }
      case 'branch': {
        const name = rest.find(x => !/^stash@/.test(x));
        const s = this.state.stash[n];
        if (!name || !s) return { ok: false, output: 'usage: git stash branch <name> [<stash>]' };
        this.state.branches[name] = s.base;
        const r = this.switchTo({ kind: 'branch', name }, name);
        if (!r.ok) return r;
        this.state.work = clone(s.work);
        this.state.index = clone(s.index);
        this.state.stash.splice(n, 1);
        return { ok: true, output: `Zu neuem Branch '${name}' gewechselt, Stash angewendet und verworfen` };
      }
      default: return { ok: false, output: `git stash ${sub}: nicht unterstützt` };
    }
  }

  // ------------------------------------------------------------ Remote

  /** Nur fuer Setups: erzeugt Commits direkt auf dem entfernten Branch. */
  remoteCommit(branch: string, message: string, files: Tree): string {
    if (!this.state.remote) this.state.remote = { branches: {} };
    const parent = this.state.remote.branches[branch];
    const tree = { ...(parent ? this.state.commits[parent].tree : {}) };
    for (const [p, v] of Object.entries(files)) { if (v === '\u0000delete') delete tree[p]; else tree[p] = v; }
    const id = this.newCommit(parent ? [parent] : [], message, tree);
    this.state.remote.branches[branch] = id;
    return id;
  }

  /** Nur fuer Setups: richtet origin ein und spiegelt die lokalen Branches. */
  initRemote(branches?: string[]): void {
    this.state.remote = { branches: {} };
    for (const b of branches ?? Object.keys(this.state.branches)) {
      this.state.remote.branches[b] = this.state.branches[b];
      this.state.tracking[b] = this.state.branches[b];
    }
  }

  /** Wie echtes Git: geloeschte Remote-Branches verschwinden nur mit --prune (-p) aus origin/…. */
  private fetch(a: string[] = []): GitResult {
    if (!this.state.remote) return { ok: false, output: "fatal: 'origin' ist kein Git-Repository" };
    const out: string[] = [];
    const prune = a.includes('--prune') || a.includes('-p');
    for (const [b, id] of Object.entries(this.state.remote.branches)) {
      const old = this.state.tracking[b];
      if (old !== id) out.push(old ? `   ${old}..${id}  ${b} -> origin/${b}` : ` * [neuer Branch]  ${b} -> origin/${b}`);
      this.state.tracking[b] = id;
    }
    if (prune) for (const b of Object.keys(this.state.tracking)) if (!(b in this.state.remote.branches)) { delete this.state.tracking[b]; out.push(` - [gelöscht]  origin/${b}`); }
    return { ok: true, output: out.join('\n') || 'Alles aktuell.' };
  }

  private pull(a: string[]): GitResult {
    const f = this.fetch();
    if (!f.ok) return f;
    const b = this.currentBranch();
    if (!b) return { ok: false, output: 'Du bist auf keinem Branch.' };
    if (!(b in this.state.tracking)) return { ok: false, output: `Kein Upstream für '${b}' auf origin.` };
    if (a.includes('--rebase') || a.includes('-r')) {
      const r = this.rebase(['origin/' + b]);
      return { ok: r.ok, output: f.output + '\n' + r.output };
    }
    const r = this.merge(['origin/' + b, ...(a.includes('--ff-only') ? ['--ff-only'] : []), ...(a.includes('--no-ff') ? ['--no-ff'] : [])]);
    return { ok: r.ok, output: f.output + '\n' + r.output };
  }

  private push(a: string[]): GitResult {
    if (!this.state.remote) return { ok: false, output: "fatal: Kein Remote 'origin' konfiguriert." };
    const force = a.includes('--force') || a.includes('-f');
    const lease = a.some(x => x.startsWith('--force-with-lease'));
    const del = a.includes('--delete') || a.includes('-d');
    const pos = a.filter(x => !x.startsWith('-'));
    if (pos[0] === 'origin') pos.shift();
    if (pos.includes('--tags') || a.includes('--tags')) return { ok: true, output: 'Tags übertragen.' };
    if (del) {
      const out: string[] = [];
      for (const b of pos) {
        if (!(b in this.state.remote.branches)) return { ok: false, output: `error: Remote-Branch '${b}' existiert nicht.` };
        delete this.state.remote.branches[b];
        delete this.state.tracking[b];
        out.push(` - [gelöscht]  ${b}`);
      }
      return { ok: true, output: out.join('\n') };
    }
    const specs = pos.length ? pos : [this.currentBranch() ?? ''];
    const out: string[] = [];
    for (const spec of specs) {
      if (spec.startsWith(':')) { return this.push(['--delete', spec.slice(1)]); }
      const [src, dst0] = spec.split(':');
      const dst = dst0 || src;
      const local = this.tryResolve(src);
      if (!local) return { ok: false, output: `error: src refspec ${src} passt zu nichts.` };
      const remoteTip = this.state.remote.branches[dst];
      if (remoteTip && remoteTip !== local && !this.isAncestor(remoteTip, local)) {
        if (lease && this.state.tracking[dst] !== remoteTip) {
          return { ok: false, output: ` ! [abgelehnt]  ${src} -> ${dst} (veralteter Stand – erst fetchen, --force-with-lease schützt fremde Commits)` };
        }
        if (!force && !lease) {
          return { ok: false, output: ` ! [abgelehnt]  ${src} -> ${dst} (non-fast-forward)\nHinweis: Remote enthält Commits, die lokal fehlen. Zuerst "git pull" (oder bewusst --force-with-lease).` };
        }
        out.push(` + ${remoteTip}...${local} ${src} -> ${dst} (erzwungenes Update)`);
      } else if (remoteTip === local) out.push('Alles aktuell.');
      else out.push(remoteTip ? `   ${remoteTip}..${local}  ${src} -> ${dst}` : ` * [neuer Branch]  ${src} -> ${dst}`);
      this.state.remote.branches[dst] = local;
      this.state.tracking[dst] = local;
    }
    return { ok: true, output: out.join('\n') };
  }

  // ------------------------------------------------------------ Vergleich

  private sigCache = new Map<string, string>();

  /**
   * Revert-Nachrichten nennen die ID des rueckgaengig gemachten Commits. Fuer den Vergleich zaehlt dessen
   * Inhalt, nicht die zufaellige ID: Wer denselben Commit neu erzeugt und dann revertiert, loest das Raetsel.
   */
  private withReferencedSignatures(message: string): string {
    return message.replace(/^(This reverts commit |changes made to )([0-9a-f]+)/gm,
      (whole, prefix: string, id: string) => (this.state.commits[id] ? `${prefix}<${this.signature(id)}>` : whole));
  }

  /** Inhaltliche Signatur eines Commits (unabhaengig vom Hash). Merge-Nachrichten zaehlen nicht. */
  signature(id: string): string {
    const cached = this.sigCache.get(id);
    if (cached) return cached;
    const c = this.state.commits[id];
    const msg = c.parents.length > 1 ? '<merge>' : this.withReferencedSignatures(c.message);
    const sig = shortHash(`${msg}|${canonTree(c.tree)}|${c.parents.map(p => this.signature(p)).join(',')}`) + shortHash(msg + c.parents.length);
    this.sigCache.set(id, sig);
    return sig;
  }

  /** Vergleichbarer Fingerabdruck des ganzen Repositories. */
  fingerprint(): RepoFingerprint {
    this.sigCache.clear();
    const sig = (id: string | null | undefined) => (id ? this.signature(id) : '-');
    const h = this.state.head;
    return {
      head: h.kind === 'branch' ? `branch:${h.name}` : `detached:${sig(h.id)}`,
      branches: Object.fromEntries(Object.entries(this.state.branches).sort().map(([k, v]) => [k, sig(v)])),
      tags: Object.fromEntries(Object.entries(this.state.tags).sort().map(([k, v]) => [k, sig(v)])),
      remote: this.state.remote ? Object.fromEntries(Object.entries(this.state.remote.branches).sort().map(([k, v]) => [k, sig(v)])) : {},
      tracking: Object.fromEntries(Object.entries(this.state.tracking).sort().map(([k, v]) => [k, sig(v)])),
      index: canonTree(this.state.index),
      work: canonTree(this.state.work),
      stash: this.state.stash.map(s => canonTree(s.work)),
      busy: !!this.state.op || !!this.state.pendingTodo || this.state.conflicts.length > 0,
    };
  }
}

export interface RepoFingerprint {
  head: string;
  branches: Record<string, string>;
  tags: Record<string, string>;
  remote: Record<string, string>;
  tracking: Record<string, string>;
  index: string;
  work: string;
  stash: string[];
  busy: boolean;
}

export interface FingerprintDiff { equal: boolean; problems: string[]; }

export function compareFingerprints(actual: RepoFingerprint, goal: RepoFingerprint): FingerprintDiff {
  const problems: string[] = [];
  if (actual.busy) problems.push('Ein Vorgang (Merge, Rebase, Cherry-Pick, Konflikt) ist noch nicht abgeschlossen.');
  const names = new Set([...Object.keys(actual.branches), ...Object.keys(goal.branches)]);
  for (const n of [...names].sort()) {
    if (!(n in goal.branches)) problems.push(`Branch '${n}' sollte es im Ziel nicht geben.`);
    else if (!(n in actual.branches)) problems.push(`Branch '${n}' fehlt.`);
    else if (actual.branches[n] !== goal.branches[n]) problems.push(`Branch '${n}' zeigt noch nicht auf den Ziel-Stand.`);
  }
  const tags = new Set([...Object.keys(actual.tags), ...Object.keys(goal.tags)]);
  for (const n of [...tags].sort()) {
    if (actual.tags[n] !== goal.tags[n]) problems.push(n in goal.tags ? `Tag '${n}' fehlt oder zeigt auf den falschen Commit.` : `Tag '${n}' sollte es nicht geben.`);
  }
  const rb = new Set([...Object.keys(actual.remote), ...Object.keys(goal.remote)]);
  for (const n of [...rb].sort()) {
    if (actual.remote[n] !== goal.remote[n]) problems.push(n in goal.remote ? `Auf origin hat '${n}' noch nicht den Ziel-Stand.` : `Branch '${n}' sollte auf origin nicht mehr existieren.`);
  }
  if (JSON.stringify(actual.tracking) !== JSON.stringify(goal.tracking)) problems.push('Die Remote-Tracking-Branches (origin/…) sind nicht auf dem Ziel-Stand – fehlt ein fetch/pull/push?');
  if (actual.head !== goal.head) problems.push(goal.head.startsWith('branch:') ? `HEAD sollte auf Branch '${goal.head.slice(7)}' stehen.` : 'HEAD steht nicht am Ziel-Commit.');
  if (actual.index !== goal.index) problems.push('Der Index (Staging-Bereich) entspricht nicht dem Ziel.');
  if (actual.work !== goal.work) problems.push('Die Dateien im Arbeitsverzeichnis entsprechen nicht dem Ziel.');
  if (JSON.stringify(actual.stash) !== JSON.stringify(goal.stash)) problems.push('Die Stash-Liste entspricht nicht dem Ziel.');
  return { equal: problems.length === 0, problems };
}

export class GitError extends Error {}

/** Standardnachricht wie bei Git: " into <branch>" ausser auf main/master. */
function defaultMergeMessage(label: string, current: string | null): string {
  const subject = label.startsWith('origin/') ? `Merge remote-tracking branch '${label}'` : `Merge branch '${label}'`;
  return current && current !== 'main' && current !== 'master' ? `${subject} into ${current}` : subject;
}

/** Revert-Nachricht wie bei Git (ab 2.43: Revert eines Reverts heisst "Reapply"). */
function revertMessage(c: Commit, mainline?: number): string {
  const first = c.message.split('\n')[0];
  const reverted = /^Revert "(.*)"$/.exec(first);
  const subject = reverted ? `Reapply "${reverted[1]}"` : `Revert "${first}"`;
  const body = c.parents.length > 1 && mainline
    ? `This reverts commit ${c.id}, reversing\nchanges made to ${c.parents[mainline - 1]}.`
    : `This reverts commit ${c.id}.`;
  return `${subject}\n\n${body}`;
}

function validRefName(n: string): boolean {
  return /^[A-Za-z0-9._\/-]+$/.test(n) && !n.startsWith('-') && !n.includes('..') && !n.endsWith('/') && n !== 'HEAD';
}

function autosquashOrder(items: { action: string; commit: string }[], commits: Record<string, Commit>): TodoItem[] {
  const result: TodoItem[] = [];
  const fix = items.filter(i => /^(fixup|squash)! /.test(commits[i.commit].message));
  const normal = items.filter(i => !fix.includes(i));
  for (const n of normal) {
    result.push({ action: 'pick', commit: n.commit });
    const subj = commits[n.commit].message.split('\n')[0];
    for (const f of fix) {
      const m = /^(fixup|squash)! (.*)$/.exec(commits[f.commit].message.split('\n')[0])!;
      if (m[2] === subj) result.push({ action: m[1] as 'fixup' | 'squash', commit: f.commit });
    }
  }
  for (const f of fix) if (!result.some(r => r.commit === f.commit)) result.push({ action: 'pick', commit: f.commit });
  return result;
}
