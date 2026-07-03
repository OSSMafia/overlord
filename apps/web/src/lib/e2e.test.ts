import { describe, expect, it } from 'vitest';
import { e2eBypassEnabled } from './e2e';

describe('e2eBypassEnabled', () => {
  it('is active for e2e/local: flag set, no identity provider', () => {
    expect(e2eBypassEnabled({ E2E_BYPASS_AUTH: '1' })).toBe(true);
  });

  it('is INERT in a real deployment: Entra configured, even if the flag leaks in', () => {
    expect(
      e2eBypassEnabled({
        E2E_BYPASS_AUTH: '1',
        AUTH_MICROSOFT_ENTRA_ID_ID: 'real-client-id',
      }),
    ).toBe(false);
  });

  it('is off when the flag is unset', () => {
    expect(e2eBypassEnabled({})).toBe(false);
    expect(e2eBypassEnabled({ E2E_BYPASS_AUTH: '0' })).toBe(false);
  });
});
