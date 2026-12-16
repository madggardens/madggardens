import { PRIVACY_PREFERENCES_CHANGED_EVENT } from './privacy-events';

export const PRIVACY_PREFERENCES_STORAGE_KEY = 'madggardens-privacy-preferences';
export const PRIVACY_PREFERENCES_VERSION = 2;
const MAX_PREFERENCE_AGE_MS = 24 * 30 * 24 * 60 * 60 * 1000;

export type PrivacyPreferencesValue = {
  analytics: boolean;
  decidedAt: string;
  version: typeof PRIVACY_PREFERENCES_VERSION;
};

export function readPrivacyPreferences(): PrivacyPreferencesValue | null {
  if (typeof window === 'undefined') return null;

  try {
    const stored = window.localStorage.getItem(PRIVACY_PREFERENCES_STORAGE_KEY);
    if (!stored) return null;

    const parsed = JSON.parse(stored) as Partial<PrivacyPreferencesValue>;
    const decidedAt = typeof parsed.decidedAt === 'string' ? Date.parse(parsed.decidedAt) : NaN;
    if (
      parsed.version !== PRIVACY_PREFERENCES_VERSION ||
      typeof parsed.analytics !== 'boolean' ||
      !Number.isFinite(decidedAt) ||
      Date.now() - decidedAt > MAX_PREFERENCE_AGE_MS
    ) {
      return null;
    }

    return parsed as PrivacyPreferencesValue;
  } catch {
    return null;
  }
}

export function savePrivacyPreferences(analytics: boolean): PrivacyPreferencesValue {
  const preferences: PrivacyPreferencesValue = {
    analytics,
    decidedAt: new Date().toISOString(),
    version: PRIVACY_PREFERENCES_VERSION,
  };

  window.localStorage.setItem(PRIVACY_PREFERENCES_STORAGE_KEY, JSON.stringify(preferences));
  window.dispatchEvent(
    new CustomEvent<PrivacyPreferencesValue>(PRIVACY_PREFERENCES_CHANGED_EVENT, {
      detail: preferences,
    }),
  );

  return preferences;
}
