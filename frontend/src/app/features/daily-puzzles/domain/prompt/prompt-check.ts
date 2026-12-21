/**
 * Daily Prompt: lokale Pruefung, ob ein Prompt die Bausteine enthaelt, die die Aufgabe verlangt.
 * Es wird nichts an eine KI geschickt. Bewertet wird der Aufbau des Prompts, nicht eine KI-Antwort.
 */

/** Ein Baustein, der im Prompt vorkommen muss. Muster sind regulaere Ausdruecke auf normalisiertem Text. */
export interface PromptCriterion {
  label: string;
  /** Warum der Baustein die Antwort der KI verbessert. */
  why: string;
  /** Mindestens eines der Muster muss passen. */
  anyOf: string[];
}

/** Etwas, das nicht in einen Prompt fuer einen externen KI-Dienst gehoert. */
export interface PromptTrap {
  label: string;
  why: string;
  pattern: string;
}

export interface PromptPuzzle {
  id: number;
  title: string;
  topic: string;
  /** 1 (leicht) bis 5 (Boss) */
  level: number;
  story: string;
  goal: string;
  /** Material, das der Prompt (teilweise) mitgeben soll, z. B. Code oder eine Fehlermeldung. */
  material?: string;
  criteria: PromptCriterion[];
  traps?: PromptTrap[];
  minWords?: number;
  /** Ein moeglicher guter Prompt; wird erst nach dem Loesen gezeigt. */
  example: string;
  hints: string[];
}

export interface CriterionOutcome { label: string; why: string; passed: boolean; }
export interface PromptEvaluation {
  solved: boolean;
  words: number;
  minWords: number;
  criteria: CriterionOutcome[];
  /** Ausgeloeste Datenschutz-Fallen; jede verhindert das Loesen. */
  leaks: { label: string; why: string }[];
  /** Der Prompt enthaelt Story oder Ziel der Aufgabe woertlich. */
  copiedTask: boolean;
}

export const DEFAULT_MIN_WORDS = 20;

/** Gilt fuer jede Aufgabe: typische Geheimnisse und Personendaten. */
export const GENERAL_TRAPS: PromptTrap[] = [
  { label: 'E-Mail-Adresse', why: 'Echte Kontaktdaten gehören nicht in einen externen KI-Dienst. Ersetze sie durch Platzhalter wie <E-Mail>.', pattern: '[a-z0-9._%+-]+@[a-z0-9.-]+\\.[a-z]{2,}' },
  { label: 'AHV-Nummer', why: 'Die AHV-Nummer ist ein besonders schützenswerter Identifikator.', pattern: '756[. ]?\\d{4}[. ]?\\d{4}[. ]?\\d{2}' },
  { label: 'IBAN', why: 'Kontonummern gehören nie in einen Prompt.', pattern: '\\bch\\d{2}[ ]?(\\d{4}[ ]?){4}\\d' },
  // Platzhalter wie <PASSWORT>, [PASSWORT], {PASSWORT}, *** oder xxxx sind erlaubt (siehe Raetsel #23).
  { label: 'Passwort im Klartext', why: 'Passwörter nie weitergeben – auch nicht zum „Prüfen“. Ersetze sie durch <PASSWORT>.', pattern: '(passwort|password|pwd|kennwort)\\s*[:=]\\s*(?![<\\[{*]|x{3,}(?=[\\s,.;\'"]|$))\\S{4,}' },
  { label: 'Zugangs-Token', why: 'API-Tokens erlauben Zugriff auf Systeme. Entfernen oder durch <TOKEN> ersetzen.', pattern: '\\b(ghp_|glpat-|sk-|xox[bp]-)[a-z0-9_-]{8,}' },
];

/** Kleinbuchstaben, Umlaute ausgeschrieben, damit "Prüfe" und "Pruefe" gleich zählen. */
export function normalizePrompt(text: string): string {
  return text.toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/\s+/g, ' ')
    .trim();
}

export function countWords(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

function matches(pattern: string, normalized: string): boolean {
  return new RegExp(pattern, 'i').test(normalized);
}

export function evaluatePrompt(puzzle: PromptPuzzle, prompt: string): PromptEvaluation {
  const normalized = normalizePrompt(prompt);
  const raw = prompt.toLowerCase();
  const minWords = puzzle.minWords ?? DEFAULT_MIN_WORDS;
  const words = countWords(prompt);
  const criteria = puzzle.criteria.map(c => ({ label: c.label, why: c.why, passed: c.anyOf.some(p => matches(p, normalized)) }));
  const leaks = [...GENERAL_TRAPS, ...(puzzle.traps ?? [])]
    .filter(t => matches(t.pattern, normalized) || matches(t.pattern, raw))
    .map(t => ({ label: t.label, why: t.why }));
  const copiedTask = normalized.includes(normalizePrompt(puzzle.goal)) || normalized.includes(normalizePrompt(puzzle.story));
  const solved = words >= minWords && criteria.every(c => c.passed) && leaks.length === 0 && !copiedTask;
  return { solved, words, minWords, criteria, leaks, copiedTask };
}
