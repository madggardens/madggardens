import { z } from 'zod';

export const weatherDaySchema = z.object({
  date: z.iso.date(),
  weatherCode: z.number().int().min(0).max(99),
  temperatureMax: z.number().finite(),
  temperatureMin: z.number().finite(),
  precipitationProbability: z.number().finite().min(0).max(100),
  precipitationSum: z.number().finite().min(0),
});

export const weatherForecastResponseSchema = z.object({
  data: z.object({
    days: z.array(weatherDaySchema).length(7),
    timezone: z.string(),
  }),
});

export type WeatherDay = z.infer<typeof weatherDaySchema>;
export type WeatherForecastResponse = z.infer<typeof weatherForecastResponseSchema>;
