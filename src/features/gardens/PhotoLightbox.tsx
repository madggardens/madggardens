import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

type PhotoLightboxProps = {
  alt: string;
  dateLabel: string;
  onClose: () => void;
  url: string;
};

export function PhotoLightbox({ alt, dateLabel, onClose, url }: PhotoLightboxProps) {
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButton.current?.focus();

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }

    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', closeOnEscape);
      previouslyFocused?.focus();
    };
  }, [onClose]);

  return createPortal(
    <div
      aria-label={`Fotografía ampliada: ${dateLabel}`}
      aria-modal="true"
      className="fixed inset-0 z-[2000] flex items-center justify-center bg-stone-950/90 p-3 backdrop-blur-sm sm:p-8"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      role="dialog"
    >
      <div className="relative flex max-h-full w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-[#122018] shadow-2xl ring-1 ring-white/15">
        <div className="flex min-h-14 items-center justify-between gap-4 border-b border-white/10 bg-[#122018] px-4 py-3 text-white sm:px-5">
          <p className="truncate text-sm font-medium">{dateLabel}</p>
          <button
            aria-label="Cerrar fotografía ampliada"
            className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-full bg-white/10 px-4 text-sm font-semibold transition hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-lime-300"
            onClick={onClose}
            ref={closeButton}
            type="button"
          >
            Cerrar ✕
          </button>
        </div>
        <div className="flex min-h-0 flex-1 items-center justify-center p-2 sm:p-4">
          <img
            alt={alt}
            className="max-h-[calc(100dvh-6.5rem)] max-w-full object-contain"
            src={url}
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}
