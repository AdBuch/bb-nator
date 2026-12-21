import { describe, expect, it } from 'vitest';
import { evaluatePrompt, normalizePrompt } from './prompt-check';
import { PROMPT_PUZZLES } from './prompt-puzzles';

describe('prompt puzzles', () => {
  it('have unique, consecutive ids', () => {
    expect(PROMPT_PUZZLES.map(p => p.id)).toEqual(PROMPT_PUZZLES.map((_, i) => i + 1));
  });

  it('compile every pattern', () => {
    for (const p of PROMPT_PUZZLES) {
      for (const c of p.criteria) for (const pattern of c.anyOf) expect(() => new RegExp(pattern)).not.toThrow();
      for (const t of p.traps ?? []) expect(() => new RegExp(t.pattern)).not.toThrow();
    }
  });

  for (const p of PROMPT_PUZZLES) {
    it(`#${p.id} ${p.title}: the example solves it, story and goal alone do not`, () => {
      const example = evaluatePrompt(p, p.example);
      expect(example.leaks, 'Musterprompt verraet Daten').toEqual([]);
      expect(example.criteria.filter(c => !c.passed).map(c => c.label), 'Musterprompt erfuellt nicht alles').toEqual([]);
      expect(example.solved).toBe(true);
      expect(evaluatePrompt(p, `${p.story} ${p.goal}`).solved, 'Aufgabentext loest die Aufgabe').toBe(false);
      expect(p.hints.length).toBeGreaterThan(0);
    });
  }

  it('flags personal data copied from the material', () => {
    for (const p of PROMPT_PUZZLES.filter(x => x.traps?.length && x.material)) {
      const pasted = evaluatePrompt(p, `${p.example}\n${p.material}`);
      expect(pasted.leaks.length, `#${p.id}`).toBeGreaterThan(0);
      expect(pasted.solved).toBe(false);
    }
  });

  it('detects general secrets and accepts placeholders', () => {
    const p = PROMPT_PUZZLES[0];
    const base = p.example;
    expect(evaluatePrompt(p, `${base} Kontakt: lea@example.ch`).leaks.map(l => l.label)).toContain('E-Mail-Adresse');
    expect(evaluatePrompt(p, `${base} password=Sommer24`).leaks.map(l => l.label)).toContain('Passwort im Klartext');
    expect(evaluatePrompt(p, `${base} password=<PASSWORT>`).leaks).toEqual([]);
    expect(evaluatePrompt(p, `${base} token ghp_abcdefgh1234`).leaks.map(l => l.label)).toContain('Zugangs-Token');
    expect(evaluatePrompt(p, `${base} AHV 756.1234.5678.97`).leaks.map(l => l.label)).toContain('AHV-Nummer');
  });

  it('normalizes umlauts and case', () => {
    expect(normalizePrompt('Prüfe  GRÖSSE  Maß')).toBe('pruefe groesse mass');
  });
});

describe('copying the task', () => {
  it('does not count as a prompt of your own', () => {
    const p = PROMPT_PUZZLES[4];
    const r = evaluatePrompt(p, `${p.example} ${p.goal}`);
    expect(r.copiedTask).toBe(true);
    expect(r.solved).toBe(false);
  });
});

describe('password placeholders', () => {
  const p = PROMPT_PUZZLES.find(x => x.id === 23)!;
  for (const placeholder of ['<PASSWORT>', '[PASSWORT]', '{PASSWORT}', '***', 'xxxx']) {
    it(`accepts password=${placeholder}`, () => {
      const r = evaluatePrompt(p, p.example.replace('password=<PASSWORT>', `password=${placeholder}`));
      expect(r.leaks).toEqual([]);
      expect(r.solved).toBe(true);
    });
  }
  it('still flags a real password, also one starting with x', () => {
    expect(evaluatePrompt(p, `${p.example} password=xyz12345`).leaks.map(l => l.label)).toContain('Passwort im Klartext');
    expect(evaluatePrompt(p, `${p.example} password=xxxx1234`).leaks.map(l => l.label)).toContain('Passwort im Klartext');
  });
});
