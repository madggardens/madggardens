export const OPEN_PRIVACY_PREFERENCES_EVENT = 'madggardens:open-privacy-preferences';
export const PRIVACY_PREFERENCES_CHANGED_EVENT = 'madggardens:privacy-preferences-changed';

export function openPrivacyPreferences() {
  window.dispatchEvent(new Event(OPEN_PRIVACY_PREFERENCES_EVENT));
}
