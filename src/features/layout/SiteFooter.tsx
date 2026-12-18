import { Link } from 'react-router-dom';

import './SiteFooter.css';
import { mapProvider } from '../map/map-config';
import { openPrivacyPreferences } from '../privacy/privacy-events';

const linkClass =
  'w-fit text-sm text-[#d9e8d8] transition hover:text-white hover:underline hover:underline-offset-4';

export function SiteFooter() {
  return (
    <footer className="site-footer" aria-label="Pie de página">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-12 sm:px-6 lg:grid-cols-[1.25fr_0.75fr_0.75fr_1fr]">
        <div className="max-w-sm">
          <Link className="flex w-fit items-center gap-3" to="/">
            <img
              alt=""
              aria-hidden="true"
              className="h-11 w-11 rounded-xl object-cover"
              src="/guerrilla-gardens-logo-simple.png"
            />
            <span className="garden-display text-xl font-semibold text-white">
              Guerrilla Gardens
            </span>
          </Link>
          <p className="mt-4 text-sm leading-6 text-[#bfd3c0]">
            Una herramienta vecinal para localizar, compartir y cuidar pequeños jardines urbanos de
            Madrid.
          </p>
        </div>

        <nav className="flex flex-col gap-3" aria-label="Mapa del sitio">
          <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-[#91b895]">Explora</h2>
          <Link className={linkClass} to="/">
            Mapa de jardines
          </Link>
          <Link className={linkClass} to="/que-es">
            Qué es el proyecto
          </Link>
          <Link className={linkClass} to="/gardens/new">
            Proponer un jardín
          </Link>
          <Link className={linkClass} to="/sugerencias">
            Sugerencias para la app
          </Link>
          <Link className={linkClass} to="/acceso">
            Iniciar sesión
          </Link>
        </nav>

        <nav className="flex flex-col gap-3" aria-label="Información legal">
          <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-[#91b895]">Legal</h2>
          <Link className={linkClass} to="/aviso-legal">
            Aviso legal
          </Link>
          <Link className={linkClass} to="/privacidad">
            Privacidad
          </Link>
          <Link className={linkClass} to="/cookies">
            Cookies y almacenamiento
          </Link>
          <button
            className={`${linkClass} text-left`}
            onClick={openPrivacyPreferences}
            type="button"
          >
            Preferencias de privacidad
          </button>
        </nav>

        <div>
          <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-[#91b895]">
            Proyecto abierto
          </h2>
          <p className="mt-3 text-sm leading-6 text-[#bfd3c0]">
            Creado por <span className="font-semibold text-white">Mario Guinda</span>.
          </p>
          <a
            className={`${linkClass} mt-3 inline-flex items-center gap-2`}
            href="https://github.com/madggardens/madggardens"
            rel="noreferrer"
            target="_blank"
          >
            Repositorio en GitHub <span aria-hidden="true">↗</span>
          </a>
          <a
            className="mt-5 inline-flex w-fit items-center gap-2 rounded-full bg-[#ffdd00] px-4 py-2.5 text-sm font-bold text-[#3d3300] shadow-sm transition hover:bg-[#ffe538] focus-visible:outline-white"
            href="https://buymeacoffee.com/marioguindb"
            rel="noreferrer"
            target="_blank"
          >
            <span aria-hidden="true">☕</span> Invítame a un café
          </a>
        </div>
      </div>

      <div className="border-t border-white/10" id="map-credits">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-5 text-xs leading-5 text-[#abc4ae] sm:px-6 md:flex-row md:items-center md:justify-between">
          <p>
            Mapas creados con{' '}
            <a
              className="footer-credit-link"
              href="https://leafletjs.com/"
              rel="noreferrer"
              target="_blank"
            >
              Leaflet
            </a>
            . Datos ©{' '}
            <a
              className="footer-credit-link"
              href="https://www.openstreetmap.org/copyright"
              rel="noreferrer"
              target="_blank"
            >
              OpenStreetMap
            </a>{' '}
            (ODbL).
            {mapProvider === 'hot' && (
              <>
                {' '}
                Teselas de{' '}
                <a
                  className="footer-credit-link"
                  href="https://www.hotosm.org/"
                  rel="noreferrer"
                  target="_blank"
                >
                  Humanitarian OpenStreetMap Team
                </a>
                .
              </>
            )}
            {mapProvider === 'maptiler' && (
              <>
                {' '}
                Representación ©{' '}
                <a
                  className="footer-credit-link"
                  href="https://www.maptiler.com/copyright/"
                  rel="noreferrer"
                  target="_blank"
                >
                  MapTiler
                </a>
                .
              </>
            )}
          </p>
          <p>© {new Date().getFullYear()} Mario Guinda</p>
        </div>
      </div>
    </footer>
  );
}
