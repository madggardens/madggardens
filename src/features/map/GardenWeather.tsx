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
  return (
    <section
      className="mt-6 rounded-[1.5rem] border border-[#c9ddd3] bg-gradient-to-br from-[#f8fcf8] via-[#f2f8f2] to-[#e5f1eb] p-5 shadow-sm sm:p-6"
      aria-labelledby="weather-title"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-semibold text-[#214b3a]" id="weather-title">
          Tiempo durante los próximos 7 días
        </h2>
        <a
          className="text-xs font-medium text-[#5f776b] underline underline-offset-2"
          href="https://open-meteo.com/"
          rel="noreferrer"
          target="_blank"
        >
          Datos: Open-Meteo
        </a>
      </div>
      <p className="mt-2 text-sm leading-6 text-[#61786b]">
        Previsión orientativa para la ubicación del jardín.
      </p>

      {isPending && (
        <p
          className="mt-4 rounded-xl border border-[#d2e2d9] bg-white/75 p-4 text-[#587060]"
          role="status"
        >
          Cargando previsión…
        </p>
      )}
      {isError && (
        <p className="mt-4 rounded-xl border border-[#e4cf9c] bg-[#fff8e7] p-4 text-[#755a1e]">
          No se ha podido cargar el tiempo. El resto de la ficha sigue disponible.
        </p>
      )}
      {forecast && (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {forecast.data.days.map((day, index) => {
            const weather = weatherPresentation(day.weatherCode);
            return (
              <li
                className={`rounded-2xl border p-3 text-center shadow-sm ${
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
                  className="my-2 block text-3xl"
                  role="img"
                  title={weather.label}
                >
                  {weather.icon}
                </span>
                <p className="text-xs text-[#62776c]">{weather.label}</p>
                <p className="mt-1 font-semibold text-[#214b34]">
                  {Math.round(day.temperatureMax)}°{' '}
                  <span className="font-normal text-[#718278]">
                    {Math.round(day.temperatureMin)}°
                  </span>
                </p>
                <p className="mt-1 text-xs font-medium text-[#39758a]">
                  💧 {day.precipitationProbability}%
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
