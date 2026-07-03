import { describe, expect, it } from 'vitest';
import { categorizeLicense } from './licenses';

describe('categorizeLicense', () => {
  it('classifies permissive licenses', () => {
    for (const id of [
      'MIT',
      'Apache-2.0',
      'BSD-3-Clause',
      'BSD-2-Clause',
      'ISC',
      '0BSD',
      'Unlicense',
      'CC0-1.0',
    ]) {
      expect(categorizeLicense(id)).toBe('permissive');
    }
  });

  it('classifies copyleft strength', () => {
    expect(categorizeLicense('GPL-3.0-only')).toBe('strong_copyleft');
    expect(categorizeLicense('GPL-2.0')).toBe('strong_copyleft');
    expect(categorizeLicense('LGPL-3.0')).toBe('weak_copyleft');
    expect(categorizeLicense('MPL-2.0')).toBe('weak_copyleft');
    expect(categorizeLicense('EPL-2.0')).toBe('weak_copyleft');
    expect(categorizeLicense('AGPL-3.0')).toBe('network_copyleft');
    expect(categorizeLicense('SSPL-1.0')).toBe('network_copyleft');
  });

  it('treats compound expressions and refs as unknown', () => {
    expect(categorizeLicense('(MIT OR Apache-2.0)')).toBe('unknown');
    expect(categorizeLicense('Apache-2.0 WITH LLVM-exception')).toBe('unknown');
    expect(categorizeLicense('LicenseRef-Custom')).toBe('unknown');
    expect(categorizeLicense('NOASSERTION')).toBe('unknown');
    expect(categorizeLicense('')).toBe('unknown');
  });
});
