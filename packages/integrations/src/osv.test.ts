import { describe, expect, it } from 'vitest';
import { firstFixedVersion, toSeverity, type OsvVulnerability } from './osv';

describe('toSeverity', () => {
  it('prefers a database-specific label', () => {
    expect(toSeverity({ id: 'X', database_specific: { severity: 'CRITICAL' } })).toBe('critical');
  });

  it('buckets by CVSS base score when no label', () => {
    const mk = (score: string): OsvVulnerability => ({
      id: 'X',
      severity: [{ type: 'CVSS_V3', score }],
    });
    expect(toSeverity(mk('9.8'))).toBe('critical');
    expect(toSeverity(mk('7.5'))).toBe('high');
    expect(toSeverity(mk('5.0'))).toBe('medium');
    expect(toSeverity(mk('2.1'))).toBe('low');
  });

  it('defaults to medium when nothing is known', () => {
    expect(toSeverity({ id: 'X' })).toBe('medium');
  });
});

describe('firstFixedVersion', () => {
  it('returns the first fixed version for the matching package', () => {
    const v: OsvVulnerability = {
      id: 'X',
      affected: [
        {
          package: { ecosystem: 'npm', name: 'left-pad' },
          ranges: [{ type: 'SEMVER', events: [{ introduced: '0' }, { fixed: '1.3.0' }] }],
        },
      ],
    };
    expect(firstFixedVersion(v, 'npm', 'left-pad')).toBe('1.3.0');
    expect(firstFixedVersion(v, 'npm', 'other')).toBeUndefined();
  });
});
