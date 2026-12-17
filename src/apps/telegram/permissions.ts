export type UserRole = 'superuser' | 'user';

/** Returns true if the user is in the allowed list (any role). */
export function hasAccess(userId: number, userRoles: Map<number, UserRole>): boolean {
  return userRoles.has(userId);
}

/** Returns true only if the user has the superuser role. */
export function isSuperuser(userId: number, userRoles: Map<number, UserRole>): boolean {
  return userRoles.get(userId) === 'superuser';
}

/** Returns the user's role, or null if they have no access. */
export function resolveRole(userId: number, userRoles: Map<number, UserRole>): UserRole | null {
  return userRoles.get(userId) ?? null;
}
