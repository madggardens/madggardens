import { z } from 'zod';

import type { WeatherForecastResponse } from '../../shared/contracts/weather';
import { ApiError } from './api';

const OPEN_METEO_API = 'https://api.open-meteo.com/v1/forecast';
const CACHE_DURATION_MS = 15 * 60 * 1000;

const openMeteoResponseSchema = z.object({
  timezone: z.string(),
  daily: z.object({
    time: z.array(z.iso.date()),
    weather_code: z.array(z.number().int()),
    temperature_2m_max: z.array(z.number()),
    temperature_2m_min: z.array(z.number()),
    precipitation_probability_max: z.array(z.number()),
    precipitation_sum: z.array(z.number()),
  }),
});

const forecastCache = new Map<string, { expiresAt: number; response: WeatherForecastResponse }>();

export async function getWeatherForecast(
  longitude: number,
  latitude: number,
): Promise<WeatherForecastResponse> {
  const cacheKey = `${latitude.toFixed(3)},${longitude.toFixed(3)}`;
  const cached = forecastCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.response;

  const search = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    daily: [
      'weather_code',
      'temperature_2m_max',
      'temperature_2m_min',
      'precipitation_probability_max',
      'precipitation_sum',
    ].join(','),
    timezone: 'Europe/Madrid',
    forecast_days: '7',
  });

  try {
    const response = await fetch(`${OPEN_METEO_API}?${search}`, {
      headers: { accept: 'application/json', 'user-agent': 'MadG Gardens/0.1' },
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) throw new Error(`Open-Meteo responded with ${response.status}`);
    const forecast = openMeteoResponseSchema.parse(await response.json());
    const { daily } = forecast;
    if (
      [
        daily.time,
        daily.weather_code,
        daily.temperature_2m_max,
        daily.temperature_2m_min,
        daily.precipitation_probability_max,
        daily.precipitation_sum,
      ].some((values) => values.length !== 7)
    ) {
      throw new Error('Open-Meteo returned an incomplete forecast');
    }

    const result: WeatherForecastResponse = {
      data: {
        timezone: forecast.timezone,
        days: daily.time.map((date, index) => ({
          date,
          weatherCode: daily.weather_code[index]!,
          temperatureMax: daily.temperature_2m_max[index]!,
          temperatureMin: daily.temperature_2m_min[index]!,
          precipitationProbability: daily.precipitation_probability_max[index]!,
          precipitationSum: daily.precipitation_sum[index]!,
        })),
      },
    };
    forecastCache.set(cacheKey, { expiresAt: Date.now() + CACHE_DURATION_MS, response: result });
    return result;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      502,
      'INTERNAL_ERROR',
      'La previsión meteorológica no está disponible en este momento.',
    );
  }
}
