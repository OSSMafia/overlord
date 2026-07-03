import { APP_ROLES, type AppRole } from './enums';

/**
 * Roles are hierarchical: a higher role satisfies any requirement met by a
 * lower one. Index in APP_ROLES = privilege level (owner highest).
 */
const RANK: Record<AppRole, number> = {
  owner: 3,
  admin: 2,
  editor: 1,
  viewer: 0,
};

export function roleAtLeast(role: AppRole, required: AppRole): boolean {
  return RANK[role] >= RANK[required];
}

/** Coarse capability map used by both server actions and UI affordances. */
export const CAPABILITIES = {
  read: 'viewer',
  write: 'editor',
  manage_integrations: 'admin',
  manage_users: 'admin',
  manage_billing: 'admin',
  transfer_ownership: 'owner',
} as const satisfies Record<string, AppRole>;

export type Capability = keyof typeof CAPABILITIES;

export function can(role: AppRole, capability: Capability): boolean {
  return roleAtLeast(role, CAPABILITIES[capability]);
}

export function isAppRole(value: unknown): value is AppRole {
  return typeof value === 'string' && (APP_ROLES as readonly string[]).includes(value);
}

/** Thrown by requireRole/requireCapability guards; mapped to 403 at the edge. */
export class ForbiddenError extends Error {
  readonly code = 'FORBIDDEN';
  constructor(message = 'You do not have permission to perform this action.') {
    super(message);
    this.name = 'ForbiddenError';
  }
}
