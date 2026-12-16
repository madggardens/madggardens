import { beforeEach, describe, expect, it } from 'vitest';

import {
  disableGoogleAnalytics,
  enableGoogleAnalytics,
  resetGoogleAnalyticsForTests,
  trackGoogleAnalyticsPageView,
} from './google-analytics';

describe('Google Analytics consent loading', () => {
  beforeEach(() => {
    document.getElementById('madggardens-google-analytics')?.remove();
    delete window.dataLayer;
    delete window.gtag;
    resetGoogleAnalyticsForTests();
  });

  it('does not load a tag for an empty or invalid measurement id', () => {
    expect(enableGoogleAnalytics('')).toBe(false);
    expect(enableGoogleAnalytics('GTM-EXAMPLE')).toBe(false);
    expect(document.querySelector('script[src*="googletagmanager"]')).toBeNull();
  });

  it('loads gtag only after analytics is enabled and queues consent before configuration', () => {
    expect(document.querySelector('script[src*="googletagmanager"]')).toBeNull();

    expect(enableGoogleAnalytics('G-EXAMPLE123')).toBe(true);

    const script = document.getElementById('madggardens-google-analytics') as HTMLScriptElement;
    expect(script.src).toContain('googletagmanager.com/gtag/js?id=G-EXAMPLE123');
    expect(window.dataLayer?.map((entry) => Array.from(entry)[0])).toEqual([
      'consent',
      'consent',
      'js',
      'config',
    ]);
  });

  it('tracks a client-side route once until the route changes', () => {
    enableGoogleAnalytics('G-EXAMPLE123');

    trackGoogleAnalyticsPageView('G-EXAMPLE123', '/gardens/1');
    trackGoogleAnalyticsPageView('G-EXAMPLE123', '/gardens/1');
    trackGoogleAnalyticsPageView('G-EXAMPLE123', '/gardens/2');

    const pageViews = window.dataLayer?.filter((entry) => {
      const [command, eventName] = Array.from(entry);
      return command === 'event' && eventName === 'page_view';
    });
    expect(pageViews).toHaveLength(2);
  });

  it('updates consent again when analytics is re-enabled after being rejected', () => {
    enableGoogleAnalytics('G-EXAMPLE123');
    disableGoogleAnalytics();
    const commandCountBeforeReEnable = window.dataLayer?.length;

    enableGoogleAnalytics('G-EXAMPLE123');

    expect(window.dataLayer).toHaveLength((commandCountBeforeReEnable ?? 0) + 1);
    expect(Array.from(window.dataLayer?.at(-1) ?? [])).toEqual([
      'consent',
      'update',
      expect.objectContaining({ analytics_storage: 'granted' }),
    ]);
  });
});
