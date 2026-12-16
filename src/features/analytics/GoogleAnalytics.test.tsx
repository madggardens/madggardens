import { act, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GoogleAnalytics } from './GoogleAnalytics';
import { resetGoogleAnalyticsForTests } from './google-analytics';
import { savePrivacyPreferences } from '../privacy/privacy-preferences-store';

describe('GoogleAnalytics', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_GOOGLE_ANALYTICS_ID', 'G-EXAMPLE123');
    window.localStorage.clear();
    document.getElementById('madggardens-google-analytics')?.remove();
    delete window.dataLayer;
    delete window.gtag;
    resetGoogleAnalyticsForTests();
  });

  it('does not request gtag before consent and loads it after an explicit acceptance', async () => {
    render(
      <MemoryRouter>
        <GoogleAnalytics />
      </MemoryRouter>,
    );

    expect(document.querySelector('script[src*="googletagmanager"]')).toBeNull();

    act(() => savePrivacyPreferences(true));

    await waitFor(() =>
      expect(document.querySelector('script[src*="googletagmanager"]')).not.toBeNull(),
    );
  });
});
