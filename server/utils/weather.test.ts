import { afterEach, describe, expect, it, vi } from 'vitest';

import { getWeatherForecast } from './weather';

describe('weather forecast', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('maps seven daily Open-Meteo entries', async () => {
    const dates = [
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-19',
      '2026-12-20',
      '2026-12-21',
    ];
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          timezone: 'Europe/Madrid',
          daily: {
            time: dates,
            weather_code: [1, 2, 3, 61, 80, 0, 45],
            temperature_2m_max: [12, 13, 14, 11, 10, 9, 8],
            temperature_2m_min: [4, 5, 6, 3, 2, 1, 0],
            precipitation_probability_max: [10, 20, 30, 70, 80, 0, 15],
            precipitation_sum: [0, 0, 0, 4.2, 3.1, 0, 0],
          },
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await getWeatherForecast(-3.681, 40.431);

    expect(result.data.days).toHaveLength(7);
    expect(result.data.days[3]).toEqual({
      date: '2026-12-18',
      weatherCode: 61,
      temperatureMax: 11,
      temperatureMin: 3,
      precipitationProbability: 70,
      precipitationSum: 4.2,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('forecast_days=7'),
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });
});
