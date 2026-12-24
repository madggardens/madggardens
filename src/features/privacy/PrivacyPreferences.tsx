import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import './PrivacyPreferences.css';
import { OPEN_PRIVACY_PREFERENCES_EVENT } from './privacy-events';
import { readPrivacyPreferences, savePrivacyPreferences } from './privacy-preferences-store';

export function PrivacyPreferences({ onOpenChange }: { onOpenChange?: (open: boolean) => void }) {
  const [preferences, setPreferences] = useState(readPrivacyPreferences);
  const [isOpen, setIsOpen] = useState(() => readPrivacyPreferences() === null);

  useEffect(() => onOpenChange?.(isOpen), [isOpen, onOpenChange]);

  useEffect(() => {
    const open = () => setIsOpen(true);
    window.addEventListener(OPEN_PRIVACY_PREFERENCES_EVENT, open);
    return () => window.removeEventListener(OPEN_PRIVACY_PREFERENCES_EVENT, open);
  }, []);

  useEffect(() => {
    if (!isOpen || !preferences) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [isOpen, preferences]);

  if (!isOpen) return null;

  function chooseAnalytics(analytics: boolean) {
    setPreferences(savePrivacyPreferences(analytics));
    setIsOpen(false);
  }

  return (
    <aside
      aria-labelledby="privacy-preferences-title"
      aria-modal="true"
      className="privacy-preferences"
      role="dialog"
    >
      <div className="privacy-preferences__header">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#5e8957]">Privacidad</p>
          <h2
            className="garden-display mt-1 text-2xl font-semibold text-[#214b33]"
            id="privacy-preferences-title"
          >
            Elige tus preferencias
          </h2>
        </div>
        {preferences && (
          <button
            aria-label="Cerrar preferencias de privacidad"
            className="privacy-preferences__close"
            onClick={() => setIsOpen(false)}
            type="button"
          >
            ×
          </button>
        )}
      </div>

      <p className="mt-3 text-sm leading-6 text-[#526b59]">
        Usamos almacenamiento imprescindible para prestar el servicio. Solo con tu permiso, Google
        Analytics nos ayudará a conocer el uso general de la web. No usamos cookies publicitarias.
      </p>

      <div className="mt-4 rounded-2xl border border-[#cfdfc8] bg-[#f3f7ed] p-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="font-bold text-[#28563b]">Necesarias</h3>
            <p className="mt-1 text-xs leading-5 text-[#607466]">
              Sesión de usuario y preferencia de privacidad.
            </p>
          </div>
          <span className="rounded-full bg-[#dcebd6] px-3 py-1 text-xs font-bold text-[#356346]">
            Siempre activas
          </span>
        </div>
      </div>

      <div className="mt-3 rounded-2xl border border-[#cfdfc8] bg-white p-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="font-bold text-[#28563b]">Analítica</h3>
            <p className="mt-1 text-xs leading-5 text-[#607466]">
              Medición de visitas y páginas consultadas mediante Google Analytics 4.
            </p>
          </div>
          <span className="rounded-full bg-[#eef1e9] px-3 py-1 text-xs font-bold text-[#526b59]">
            {preferences?.analytics ? 'Aceptada' : 'Opcional'}
          </span>
        </div>
      </div>

      <p className="mt-3 text-xs leading-5 text-[#687d6d]">
        Puedes rechazar la analítica sin perder ninguna función y cambiar tu decisión en cualquier
        momento. Consulta el detalle en{' '}
        <Link
          className="font-bold text-[#3e7b52] underline underline-offset-2"
          to="/cookies"
          onClick={() => setIsOpen(false)}
        >
          Cookies y almacenamiento
        </Link>
        .
      </p>

      <div className="privacy-preferences__actions">
        <button
          className="privacy-preferences__choice privacy-preferences__choice--necessary"
          onClick={() => chooseAnalytics(false)}
          type="button"
        >
          Rechazar analítica
        </button>
        <button
          className="privacy-preferences__choice privacy-preferences__choice--analytics"
          onClick={() => chooseAnalytics(true)}
          type="button"
        >
          Aceptar analítica
        </button>
      </div>
    </aside>
  );
}
