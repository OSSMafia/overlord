import { describe, expect, it } from 'vitest';
import { can, isAppRole, roleAtLeast } from './rbac';

describe('roleAtLeast', () => {
  it('treats higher roles as satisfying lower requirements', () => {
    expect(roleAtLeast('owner', 'viewer')).toBe(true);
    expect(roleAtLeast('admin', 'editor')).toBe(true);
    expect(roleAtLeast('editor', 'editor')).toBe(true);
  });

  it('rejects when the role is below the requirement', () => {
    expect(roleAtLeast('viewer', 'editor')).toBe(false);
    expect(roleAtLeast('editor', 'admin')).toBe(false);
    expect(roleAtLeast('admin', 'owner')).toBe(false);
  });
});

describe('can', () => {
  it('maps capabilities to the minimum role', () => {
    expect(can('viewer', 'read')).toBe(true);
    expect(can('viewer', 'write')).toBe(false);
    expect(can('editor', 'write')).toBe(true);
    expect(can('editor', 'manage_users')).toBe(false);
    expect(can('admin', 'manage_users')).toBe(true);
    expect(can('admin', 'transfer_ownership')).toBe(false);
    expect(can('owner', 'transfer_ownership')).toBe(true);
  });
});

describe('isAppRole', () => {
  it('validates known roles only', () => {
    expect(isAppRole('owner')).toBe(true);
    expect(isAppRole('superuser')).toBe(false);
    expect(isAppRole(42)).toBe(false);
  });
});
