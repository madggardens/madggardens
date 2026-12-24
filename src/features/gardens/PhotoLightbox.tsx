import { useEffect, useRef } from 'react';
import { createPortal, flushSync } from 'react-dom';

type PhotoLightboxProps = {
  alt: string;
  dateLabel: string;
  nextUrl?: string;
  previousUrl?: string;
  onNext?: () => void;
  onPrevious?: () => void;
  onClose: () => void;
  positionLabel?: string;
  url: string;
};

const secondaryButton =
  'items-center justify-center border border-[#82a27c] bg-[#f7faf1] font-semibold text-[#214b34] transition-colors enabled:hover:bg-[#e1edd9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#28563b] disabled:border-[#ccd9c5] disabled:bg-[#edf2e8] disabled:text-[#617565]';

export function PhotoLightbox({
  alt,
  dateLabel,
  nextUrl,
  previousUrl,
  onNext,
  onPrevious,
  onClose,
  positionLabel,
  url,
}: PhotoLightboxProps) {
  const closeButton = useRef<HTMLButtonElement>(null);
  const photoTrack = useRef<HTMLDivElement>(null);
  const touchStart = useRef<{ x: number; y: number; time: number } | undefined>(undefined);
  const swipeAnimation = useRef<Animation | undefined>(undefined);
  const hasNext = Boolean(nextUrl);
  const hasPrevious = Boolean(previousUrl);
  const actions = useRef({ hasNext, hasPrevious, onClose, onNext, onPrevious });

  useEffect(() => {
    actions.current = { hasNext, hasPrevious, onClose, onNext, onPrevious };
  }, [hasNext, hasPrevious, onClose, onNext, onPrevious]);

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButton.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      const current = actions.current;
      if (event.key === 'Escape') current.onClose();
      if (swipeAnimation.current) return;
      if (event.key === 'ArrowLeft' && current.hasPrevious) current.onPrevious?.();
      if (event.key === 'ArrowRight' && current.hasNext) current.onNext?.();
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      swipeAnimation.current?.cancel();
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      previouslyFocused?.focus();
    };
  }, []);

  function navigateToPhoto(navigate?: () => void) {
    if (!swipeAnimation.current) navigate?.();
  }

  function finishSwipe(x?: number, y?: number) {
    const start = touchStart.current;
    touchStart.current = undefined;
    const track = photoTrack.current;
    if (!start || !track) return;

    const distance = x === undefined ? 0 : x - start.x;
    const verticalDistance = y === undefined ? 0 : y - start.y;
    const threshold = Math.min(96, Math.max(48, track.clientWidth * 0.22));
    const fastFlick = Math.abs(distance) >= 28 && performance.now() - start.time < 180;
    const shouldAdvance =
      Math.abs(distance) > Math.abs(verticalDistance) * 1.15 &&
      (Math.abs(distance) >= threshold || fastFlick);
    const navigate = shouldAdvance ? (distance < 0 ? onNext : onPrevious) : undefined;
    const canNavigate = navigate && (distance < 0 ? hasNext : hasPrevious);
    const destination = canNavigate ? (distance < 0 ? '-100%' : '100%') : '0px';

    if (
      !track.style.transform ||
      typeof track.animate !== 'function' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      track.style.transform = '';
      if (canNavigate) navigate();
      return;
    }

    const animation = track.animate(
      [{ transform: track.style.transform }, { transform: `translateX(${destination})` }],
      {
        duration: canNavigate ? 240 : 200,
        easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)',
        fill: 'forwards',
      },
    );
    swipeAnimation.current = animation;
    animation.onfinish = () => {
      if (canNavigate) flushSync(navigate);
      track.style.transform = '';
      animation.cancel();
      swipeAnimation.current = undefined;
    };
  }

  return createPortal(
    <div
      aria-label={`Fotografía ampliada: ${dateLabel}`}
      aria-modal="true"
      className="fixed inset-0 z-[2000] flex items-center justify-center bg-stone-900/35 p-2 sm:p-5 lg:p-8"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      role="dialog"
    >
      <div className="relative grid h-full w-full grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden rounded-2xl border border-[#cbdcc4] text-[#193c2b] shadow-[0_12px_40px_rgb(25_60_43/22%)] backdrop-blur-lg sm:max-h-[calc(100dvh-2.5rem)] sm:max-w-7xl sm:rounded-3xl lg:max-h-[calc(100dvh-4rem)]">
        <div className="flex min-h-16 items-center justify-between gap-4 border-b border-[#cbdcc4] bg-[#f8faf2] px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{dateLabel}</p>
            {positionLabel && <p className="mt-0.5 text-xs text-[#526b59]">{positionLabel}</p>}
          </div>
          <button
            aria-label="Cerrar fotografía ampliada"
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-[#28563b] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#193c2b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#28563b]"
            onClick={onClose}
            ref={closeButton}
            type="button"
          >
            Cerrar <span aria-hidden="true">✕</span>
          </button>
        </div>
        <div
          className="relative min-h-0 touch-[pan-y_pinch-zoom] overflow-hidden"
          onTouchCancel={() => finishSwipe()}
          onTouchEnd={(event) => {
            const touch = event.changedTouches[0];
            if (touch) finishSwipe(touch.clientX, touch.clientY);
          }}
          onTouchMove={(event) => {
            const start = touchStart.current;
            const track = photoTrack.current;
            const touch = event.touches[0];
            if (!start || !track || !touch) return;

            const distance = touch.clientX - start.x;
            const verticalDistance = touch.clientY - start.y;
            if (
              Math.abs(verticalDistance) > 10 &&
              Math.abs(verticalDistance) > Math.abs(distance)
            ) {
              finishSwipe();
              return;
            }
            if (Math.abs(distance) < 6 && !track.style.transform) return;

            const hasNeighbor = distance < 0 ? hasNext : hasPrevious;
            const offset = hasNeighbor ? distance : distance * 0.2;
            track.style.transform = `translateX(${offset}px)`;
          }}
          onTouchStart={(event) => {
            if (event.touches.length !== 1) {
              finishSwipe();
              return;
            }
            if (swipeAnimation.current) return;
            const touch = event.touches[0];
            if (touch) {
              touchStart.current = { x: touch.clientX, y: touch.clientY, time: performance.now() };
            }
          }}
        >
          <div className="relative h-full select-none" ref={photoTrack}>
            {previousUrl && (
              <img
                alt=""
                aria-hidden="true"
                className="absolute inset-0 h-full w-full -translate-x-full object-contain p-2 sm:p-6 lg:p-8"
                draggable="false"
                src={previousUrl}
              />
            )}
            <img
              alt={alt}
              className="absolute inset-0 h-full w-full object-contain p-2 sm:p-6 lg:p-8"
              draggable="false"
              src={url}
            />
            {nextUrl && (
              <img
                alt=""
                aria-hidden="true"
                className="absolute inset-0 h-full w-full translate-x-full object-contain p-2 sm:p-6 lg:p-8"
                draggable="false"
                src={nextUrl}
              />
            )}
          </div>
          {hasPrevious && (
            <button
              aria-label="Ver fotografía anterior"
              className={`${secondaryButton} absolute left-3 top-1/2 hidden min-h-12 min-w-12 -translate-y-1/2 rounded-full text-xl shadow-md focus-visible:ring-4 focus-visible:ring-[#f7faf1] sm:inline-flex lg:left-5`}
              onClick={() => navigateToPhoto(onPrevious)}
              type="button"
            >
              <span aria-hidden="true">←</span>
            </button>
          )}
          {hasNext && (
            <button
              aria-label="Ver fotografía siguiente"
              className={`${secondaryButton} absolute right-3 top-1/2 hidden min-h-12 min-w-12 -translate-y-1/2 rounded-full text-xl shadow-md focus-visible:ring-4 focus-visible:ring-[#f7faf1] sm:inline-flex lg:right-5`}
              onClick={() => navigateToPhoto(onNext)}
              type="button"
            >
              <span aria-hidden="true">→</span>
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3 border-t border-[#cbdcc4] bg-[#f8faf2] p-3 sm:hidden">
          <button
            className={`${secondaryButton} inline-flex min-h-12 gap-2 rounded-xl px-2 text-sm`}
            disabled={!hasPrevious}
            onClick={() => navigateToPhoto(onPrevious)}
            type="button"
          >
            <span aria-hidden="true">←</span> Anterior
          </button>
          <button
            className={`${secondaryButton} inline-flex min-h-12 gap-2 rounded-xl px-2 text-sm`}
            disabled={!hasNext}
            onClick={() => navigateToPhoto(onNext)}
            type="button"
          >
            Siguiente <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
