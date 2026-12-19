import { describe, expect, it } from 'vitest';
import { roleView } from './session';

describe('role navigation', () => {
  it('shows the learner view only for apprentices', () => {
    expect(roleView(['APPRENTICE'])).toEqual({mentor:false, learner:true, administrator:false, auditor:false});
  });
  it('admits both trainers to the mentor UI', () => {
    expect(roleView(['MENTOR']).mentor).toBe(true);
    expect(roleView(['BB_LEAD']).mentor).toBe(true);
  });
  it('does not grant educational views to admin, auditor or unknown roles', () => {
    for (const roles of [['ADMIN'], ['AUDITOR'], ['UNKNOWN'], []]) {
      expect(roleView(roles).mentor).toBe(false);
      expect(roleView(roles).learner).toBe(false);
    }
  });
  it('supports a user with multiple explicit roles', () => {
    expect(roleView(['APPRENTICE', 'MENTOR']).learner).toBe(true);
    expect(roleView(['APPRENTICE', 'MENTOR']).mentor).toBe(true);
  });
});
