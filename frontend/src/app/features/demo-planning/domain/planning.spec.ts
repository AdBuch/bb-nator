import {describe, expect, it} from 'vitest';
import {toPlannedMinutes, formatEffort, demoRoadmap} from './planning';
describe('demo effort planning', () => {
  it('converts quarter-hours and keeps unestimated tasks distinct', () => {
    expect(toPlannedMinutes('')).toBeNull();
    expect(toPlannedMinutes('0.25')).toBe(15);
    expect(toPlannedMinutes('3.5')).toBe(210);
    expect(formatEffort(null)).toBe('Nicht geschätzt');
  });
  it('rejects invalid quantities', () => {
    for (const value of ['-1','0','0.1','41','abc','Infinity']) expect(()=>toPlannedMinutes(value)).toThrow();
  });
  it('has eight fictional semester milestones', () => expect(demoRoadmap).toHaveLength(8));
});
