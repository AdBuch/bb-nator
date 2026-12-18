export interface SessionUser {
  subject: string;
  displayName: string;
  tenantId: string;
  roles: string[];
}

export interface RoleView {
  mentor: boolean;
  learner: boolean;
  administrator: boolean;
  auditor: boolean;
}

// Navigation only; access to real educational records must be checked on the server.
export function roleView(roles: readonly string[]): RoleView {
  return {
    mentor: roles.includes('MENTOR') || roles.includes('BB_LEAD'),
    learner: roles.includes('APPRENTICE'),
    administrator: roles.includes('ADMIN'),
    auditor: roles.includes('AUDITOR')
  };
}
