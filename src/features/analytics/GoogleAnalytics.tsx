import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

import {
  disableGoogleAnalytics,
  enableGoogleAnalytics,
  isGoogleAnalyticsMeasurementId,
  trackGoogleAnalyticsPageView,
} from './google-analytics';
import { PRIVACY_PREFERENCES_CHANGED_EVENT } from '../privacy/privacy-events';
import {
  readPrivacyPreferences,
  type PrivacyPreferencesValue,
} from '../privacy/privacy-preferences-store';

export function GoogleAnalytics() {
  const measurementId = (import.meta.env.VITE_GOOGLE_ANALYTICS_ID ?? '').trim();
  const location = useLocation();
  const [analyticsAllowed, setAnalyticsAllowed] = useState(
    () => readPrivacyPreferences()?.analytics === true,
  );

  useEffect(() => {
    const preferencesChanged = (event: Event) => {
      const preferences = (event as CustomEvent<PrivacyPreferencesValue>).detail;
      setAnalyticsAllowed(preferences.analytics);
      if (!preferences.analytics) disableGoogleAnalytics();
    };

    window.addEventListener(PRIVACY_PREFERENCES_CHANGED_EVENT, preferencesChanged);
    return () => window.removeEventListener(PRIVACY_PREFERENCES_CHANGED_EVENT, preferencesChanged);
  }, []);

  useEffect(() => {
    if (!analyticsAllowed || !isGoogleAnalyticsMeasurementId(measurementId)) return;

    enableGoogleAnalytics(measurementId);
    trackGoogleAnalyticsPageView(
      measurementId,
      `${location.pathname}${location.search}${location.hash}`,
    );
  }, [analyticsAllowed, location.hash, location.pathname, location.search, measurementId]);

  return null;
}
