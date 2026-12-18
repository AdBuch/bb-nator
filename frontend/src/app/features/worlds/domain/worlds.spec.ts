import { describe, expect, it } from 'vitest';
import { nextSmtpStep, smtpSteps, worldCards, type SmtpStep } from './worlds';
describe('world navigation and labs', () => {
  it('uses unique world card actions', () => expect(new Set(worldCards.map(c=>c.action)).size).toBe(worldCards.length));
  it('rejects SMTP commands out of sequence without mutating progress', () => {
    const history: SmtpStep[] = [];
    expect(nextSmtpStep(history, 'DATA')).toEqual({history:[],valid:false});
    expect(history).toEqual([]);
  });
  it('completes the entire sequence and refuses further commands', () => {
    let history: readonly SmtpStep[] = [];
    for (const step of smtpSteps) { const result = nextSmtpStep(history,step); expect(result.valid).toBe(true); history=result.history; }
    expect(history).toEqual(smtpSteps);
    expect(nextSmtpStep(history,'EHLO').valid).toBe(false);
  });
});
