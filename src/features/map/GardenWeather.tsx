import { useState } from 'react';

import type { WeatherForecastResponse } from '../../../shared/contracts/weather';

const dateFormatter = new Intl.DateTimeFormat('es-ES', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'Europe/Madrid',
});

function weatherPresentation(code: number) {
  if (code === 0) return { icon: '☀️', label: 'Despejado' };
  if (code <= 3) return { icon: '⛅', label: 'Nubes y claros' };
  if (code <= 48) return { icon: '🌫️', label: 'Niebla' };
  if (code <= 57) return { icon: '🌦️', label: 'Llovizna' };
  if (code <= 67) return { icon: '🌧️', label: 'Lluvia' };
  if (code <= 77) return { icon: '🌨️', label: 'Nieve' };
  if (code <= 82) return { icon: '🌦️', label: 'Chubascos' };
  if (code <= 86) return { icon: '🌨️', label: 'Chubascos de nieve' };
  return { icon: '⛈️', label: 'Tormenta' };
}

type GardenWeatherProps = {
  forecast?: WeatherForecastResponse;
  isPending: boolean;
  isError: boolean;
};

export function GardenWeather({ forecast, isPending, isError }: GardenWeatherProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const today = forecast?.data.days[0];
  const todayWeather = today ? weatherPresentation(today.weatherCode) : undefined;

  return (
    <section
      className="mt-5 overflow-hidden rounded-[1.25rem] border border-[#c9ddd3] bg-gradient-to-br from-[#f8fcf8] via-[#f2f8f2] to-[#e5f1eb] shadow-sm sm:mt-6 sm:rounded-[1.5rem]"
      aria-label="Previsión meteorológica"
    >
      <button
        aria-controls="weather-details"
        aria-expanded={isExpanded}
        className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left sm:hidden"
        onClick={() => setIsExpanded((expanded) => !expanded)}
        type="button"
      >
        <span className="min-w-0">
          <span className="block text-base font-semibold text-[#214b3a]">
            Tiempo · próximos 7 días
          </span>
          {today && todayWeather && (
            <span className="mt-0.5 block truncate text-sm text-[#526d5d]">
              <span aria-hidden="true">{todayWeather.icon}</span> Hoy:{' '}
              {Math.round(today.temperatureMax)}° /{Math.round(today.temperatureMin)}° · lluvia{' '}
              {today.precipitationProbability}%
            </span>
          )}
          {isPending && <span className="mt-0.5 block text-sm text-[#61786b]">Cargando…</span>}
          {isError && <span className="mt-0.5 block text-sm text-[#755a1e]">No disponible</span>}
        </span>
        <span
          aria-hidden="true"
          className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[#bfd5c8] bg-white/80 text-xl text-[#315642] transition-transform ${isExpanded ? 'rotate-180' : ''}`}
        >
          ⌄
        </span>
      </button>

      <div className="hidden items-baseline justify-between gap-4 px-6 pt-6 sm:flex">
        <h2 className="text-xl font-semibold text-[#214b3a]">Tiempo durante los próximos 7 días</h2>
        <a
          className="inline-flex min-h-11 items-center text-sm font-medium text-[#5f776b] underline underline-offset-2"
          href="https://open-meteo.com/"
          rel="noreferrer"
          target="_blank"
        >
          Datos: Open-Meteo
        </a>
      </div>

      <div
        className={`${isExpanded ? 'block' : 'hidden'} border-t border-[#d6e5dc] px-4 pb-4 pt-3 sm:block sm:border-t-0 sm:px-6 sm:pb-6 sm:pt-0`}
        id="weather-details"
      >
        <p className="text-sm leading-6 text-[#61786b] sm:mt-2">
          Previsión orientativa para la ubicación del jardín.
        </p>

        {isPending && (
          <p
            className="mt-3 rounded-xl border border-[#d2e2d9] bg-white/75 p-4 text-[#587060] sm:mt-4"
            role="status"
          >
            Cargando previsión…
          </p>
        )}
        {isError && (
          <p className="mt-3 rounded-xl border border-[#e4cf9c] bg-[#fff8e7] p-4 text-[#755a1e] sm:mt-4">
            No se ha podido cargar el tiempo. El resto de la ficha sigue disponible.
          </p>
        )}
        {forecast && (
          <ul className="mt-3 flex snap-x gap-2 overflow-x-auto pb-2 sm:mt-4 sm:grid sm:grid-cols-4 sm:gap-3 sm:overflow-visible sm:pb-0 lg:grid-cols-7">
            {forecast.data.days.map((day, index) => {
              const weather = weatherPresentation(day.weatherCode);
              return (
                <li
                  className={`min-w-[7.25rem] snap-start rounded-2xl border p-3 text-center shadow-sm sm:min-w-0 ${
                    index === 0
                      ? 'border-[#78a98a] bg-[#e5f2e7] ring-2 ring-[#8eb99a]/20'
                      : 'border-[#d2e2d9] bg-white/80'
                  }`}
                  key={day.date}
                >
                  <p className="text-sm font-semibold capitalize text-[#315642]">
                    {index === 0 ? 'Hoy' : dateFormatter.format(new Date(`${day.date}T12:00:00Z`))}
                  </p>
                  <span
                    aria-label={weather.label}
                    className="my-1.5 block text-2xl sm:my-2 sm:text-3xl"
                    role="img"
                    title={weather.label}
                  >
                    {weather.icon}
                  </span>
                  <p className="text-sm text-[#62776c]">{weather.label}</p>
                  <p className="mt-1 font-semibold text-[#214b34]">
                    {Math.round(day.temperatureMax)}°{' '}
                    <span className="font-normal text-[#718278]">
                      {Math.round(day.temperatureMin)}°
                    </span>
                  </p>
                  <p className="mt-1 text-sm font-medium text-[#39758a]">
                    💧 {day.precipitationProbability}%
                  </p>
                </li>
              );
            })}
          </ul>
        )}

        <a
          className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-[#5f776b] underline underline-offset-2 sm:hidden"
          href="https://open-meteo.com/"
          rel="noreferrer"
          target="_blank"
        >
          Datos: Open-Meteo
        </a>
      </div>
    </section>
  );
}
