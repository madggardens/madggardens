import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PRIVACY_PREFERENCES_CHANGED_EVENT } from './privacy-events';
import {
  PRIVACY_PREFERENCES_STORAGE_KEY,
  readPrivacyPreferences,
  savePrivacyPreferences,
} from './privacy-preferences-store';

describe('privacy preferences storage', () => {
  beforeEach(() => window.localStorage.clear());

  it('requires a new decision when only the legacy notice was acknowledged', () => {
    window.localStorage.setItem(
      PRIVACY_PREFERENCES_STORAGE_KEY,
      JSON.stringify({ acknowledgedAt: new Date().toISOString(), version: 1 }),
    );

    expect(readPrivacyPreferences()).toBeNull();
  });

  it('persists and announces an explicit analytics choice', () => {
    const listener = vi.fn();
    window.addEventListener(PRIVACY_PREFERENCES_CHANGED_EVENT, listener);

    const preferences = savePrivacyPreferences(false);

    expect(readPrivacyPreferences()).toEqual(preferences);
    expect(listener).toHaveBeenCalledOnce();
    window.removeEventListener(PRIVACY_PREFERENCES_CHANGED_EVENT, listener);
  });

  it('asks again after the preference is older than 24 months', () => {
    window.localStorage.setItem(
      PRIVACY_PREFERENCES_STORAGE_KEY,
      JSON.stringify({
        analytics: true,
        decidedAt: '2020-01-01T00:00:00.000Z',
        version: 2,
      }),
    );

    expect(readPrivacyPreferences()).toBeNull();
  });
});
