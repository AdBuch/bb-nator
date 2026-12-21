/** Tageslogik und lokaler Fortschritt der Raetsel. Fortschritt bleibt im Browser (localStorage), keine Server-Daten. */

export type GameKind = 'git' | 'sql' | 'prompt';
export const GAME_KINDS: GameKind[] = ['git', 'sql', 'prompt'];

/** Erster Tag der Raetselreihe. An diesem Tag gibt es Raetsel Nr. 1. */
export const DAILY_START = '2026-12-18';

const DAY_MS = 86_400_000;

export function localDayKey(d: Date): string {
  const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0'), day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function dayNumber(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
}

/** Nummer (1-basiert) des Tagesraetsels; nach dem letzten beginnt die Reihe von vorne. */
export function dailyNumber(today: Date, total: number, start = DAILY_START): number {
  const idx = dayNumber(localDayKey(today)) - dayNumber(start);
  if (idx < 0) return 1;
  return (idx % total) + 1;
}

/** Wie viele Raetsel sind bis heute freigeschaltet (Archiv)? */
export function unlockedCount(today: Date, total: number, start = DAILY_START): number {
  const idx = dayNumber(localDayKey(today)) - dayNumber(start);
  return Math.max(1, Math.min(total, idx + 1));
}

export interface SolvedEntry { day: string; tries: number; }
export interface GameProgress { solved: Record<number, SolvedEntry>; streak: number; lastDailyDay: string | null; }
export type Progress = Record<GameKind, GameProgress>;

export const STORAGE_KEY = 'bbnator.daily-puzzles.v1';

export function emptyProgress(): Progress {
  const empty = (): GameProgress => ({ solved: {}, streak: 0, lastDailyDay: null });
  return { git: empty(), sql: empty(), prompt: empty() };
}

export interface KeyValueStore { getItem(k: string): string | null; setItem(k: string, v: string): void; }

export function loadProgress(store: KeyValueStore | null): Progress {
  try {
    const raw = store?.getItem(STORAGE_KEY);
    if (!raw) return emptyProgress();
    const p = JSON.parse(raw) as Partial<Progress>;
    const e = emptyProgress();
    return { git: { ...e.git, ...p.git }, sql: { ...e.sql, ...p.sql }, prompt: { ...e.prompt, ...p.prompt } };
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(store: KeyValueStore | null, p: Progress): void {
  try { store?.setItem(STORAGE_KEY, JSON.stringify(p)); } catch { /* Speicher voll oder gesperrt: Fortschritt nur in dieser Sitzung */ }
}

/** Haelt eine Loesung fest. Zaehlt fuer die Serie nur, wenn es das heutige Tagesraetsel ist. */
export function recordSolved(p: Progress, game: GameKind, id: number, tries: number, today: Date, isDaily: boolean): Progress {
  const g = p[game];
  const day = localDayKey(today);
  const solved = { ...g.solved };
  if (!solved[id]) solved[id] = { day, tries };
  let { streak, lastDailyDay } = g;
  if (isDaily && lastDailyDay !== day) {
    streak = lastDailyDay && dayNumber(day) - dayNumber(lastDailyDay) === 1 ? streak + 1 : 1;
    lastDailyDay = day;
  }
  return { ...p, [game]: { solved, streak, lastDailyDay } };
}

/** Serie, wie sie heute angezeigt wird (verfaellt, wenn gestern nichts geloest wurde). */
export function currentStreak(g: GameProgress, today: Date): number {
  if (!g.lastDailyDay) return 0;
  const diff = dayNumber(localDayKey(today)) - dayNumber(g.lastDailyDay);
  return diff <= 1 ? g.streak : 0;
}
