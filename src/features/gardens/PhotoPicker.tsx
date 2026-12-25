import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';

import { suggestedPhotoDate, todayInputDate } from './photo-dates';
import { PhotoCamera } from './PhotoCamera';

type PhotoPickerTheme = 'light' | 'dark';

type PhotoPickerProps = {
  dates: string[];
  disabled?: boolean;
  camera?: boolean;
  recognize?: (file: File, signal: AbortSignal) => Promise<string>;
  files: File[];
  helperText: string;
  inputLabel: string;
  label: string;
  max: number;
  onChange: (files: File[], dates: string[]) => void;
  required?: boolean;
  theme?: PhotoPickerTheme;
};

function PhotoPreview({ file }: { file: File }) {
  const [url] = useState(() => URL.createObjectURL(file));
  const revokeTimeoutRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (revokeTimeoutRef.current) clearTimeout(revokeTimeoutRef.current);
    return () => {
      revokeTimeoutRef.current = setTimeout(() => URL.revokeObjectURL(url), 0);
    };
  }, [url]);

  return (
    <img alt={`Vista previa de ${file.name}`} className="h-full w-full object-cover" src={url} />
  );
}

export const PhotoPicker = forwardRef<HTMLInputElement, PhotoPickerProps>(function PhotoPicker(
  {
    dates,
    camera = false,
    disabled = false,
    files,
    helperText,
    inputLabel,
    label,
    max,
    onChange,
    recognize,
    required = false,
    theme = 'light',
  },
  forwardedRef,
) {
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<AbortController | null>(null);
  const [recognition, setRecognition] = useState<{
    file: File;
    message: string;
    error?: boolean;
  }>();
  const [recognizing, setRecognizing] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [limitMessage, setLimitMessage] = useState<string>();
  const isDark = theme === 'dark';
  const atLimit = files.length >= max;

  useImperativeHandle(forwardedRef, () => inputRef.current as HTMLInputElement);
  useEffect(() => () => recognitionRef.current?.abort(), []);

  async function recognizePhoto(file: File) {
    if (!recognize || recognitionRef.current) return;
    const request = new AbortController();
    recognitionRef.current = request;
    setRecognizing(true);
    setRecognition({ file, message: 'Reconociendo especie…' });
    try {
      const message = await recognize(file, request.signal);
      if (!request.signal.aborted) setRecognition({ file, message });
    } catch (error) {
      if (!request.signal.aborted) {
        setRecognition({
          file,
          message: error instanceof Error ? error.message : 'No se ha podido reconocer la planta.',
          error: true,
        });
      }
    } finally {
      recognitionRef.current = null;
      if (!request.signal.aborted) setRecognizing(false);
    }
  }

  function addFiles(selected: File[]) {
    if (selected.length === 0) return;
    const available = Math.max(0, max - files.length);
    const accepted = selected.slice(0, available);
    const nextFiles = [...files, ...accepted];
    const nextDates = [...dates, ...accepted.map(suggestedPhotoDate)];
    onChange(nextFiles, nextDates);
    setLimitMessage(
      accepted.length < selected.length
        ? `Solo se pueden seleccionar ${max} fotografías. No se han añadido las restantes.`
        : undefined,
    );
  }

  function removeFile(index: number) {
    onChange(
      files.filter((_, fileIndex) => fileIndex !== index),
      dates.filter((_, dateIndex) => dateIndex !== index),
    );
    setLimitMessage(undefined);
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">{label}</p>
          <p className={`mt-1 text-sm ${isDark ? 'text-stone-400' : 'text-[#687d6d]'}`}>
            {helperText}
          </p>
        </div>
        <button
          className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
            isDark
              ? 'border-lime-500/60 bg-lime-400/10 text-lime-300 hover:bg-lime-400/20'
              : 'border-[#8faf83] bg-[#eef5e8] text-[#28563b] hover:bg-[#e2eedb]'
          }`}
          disabled={disabled || atLimit}
          onClick={() => inputRef.current?.click()}
          type="button"
        >
          <svg aria-hidden="true" className="h-5 w-5" fill="none" viewBox="0 0 24 24">
            <path
              d="M4 7.5h3l1.4-2h7.2l1.4 2h3v11H4v-11Z"
              stroke="currentColor"
              strokeLinejoin="round"
              strokeWidth="1.8"
            />
            <circle cx="12" cy="13" r="3.25" stroke="currentColor" strokeWidth="1.8" />
          </svg>
          {files.length === 0 ? 'Añadir fotografías' : 'Añadir más'}
        </button>
        {camera && (
          <button
            className="min-h-11 rounded-xl border border-current px-4 py-2.5 text-sm font-semibold disabled:opacity-50"
            disabled={disabled || atLimit}
            onClick={() => {
              if (navigator.mediaDevices) setCameraOpen(true);
              else cameraRef.current?.click();
            }}
            type="button"
          >
            Hacer foto
          </button>
        )}
      </div>
      {cameraOpen && !disabled && !atLimit && (
        <PhotoCamera onCapture={(file) => addFiles([file])} onClose={() => setCameraOpen(false)} />
      )}

      <input
        accept="image/jpeg,image/png,image/webp"
        aria-label={inputLabel}
        className="sr-only"
        disabled={disabled || atLimit}
        multiple
        onChange={(event) => {
          addFiles(Array.from(event.target.files ?? []));
          event.target.value = '';
        }}
        ref={inputRef}
        required={required && files.length === 0}
        type="file"
      />

      <p
        className={`mt-3 text-sm ${files.length > 0 ? (isDark ? 'text-lime-300' : 'text-[#3e7b52]') : isDark ? 'text-stone-400' : 'text-[#687d6d]'}`}
        role="status"
      >
        {files.length > 0
          ? `${files.length} de ${max} ${files.length === 1 ? 'fotografía seleccionada' : 'fotografías seleccionadas'}.`
          : 'Todavía no has seleccionado ninguna fotografía.'}
      </p>
      {camera && (
        <input
          accept="image/*"
          aria-label="Cámara"
          capture="environment"
          className="sr-only"
          disabled={disabled || atLimit}
          onChange={(event) => {
            addFiles(Array.from(event.target.files ?? []));
            event.target.value = '';
          }}
          ref={cameraRef}
          type="file"
        />
      )}
      {recognize && files.length > 0 && (
        <p className="mt-2 text-sm">
          Al reconocer una especie, la foto se envía a{' '}
          <a className="underline" href="https://my.plantnet.org/" target="_blank" rel="noreferrer">
            Pl@ntNet
          </a>
          .
        </p>
      )}
      {limitMessage && (
        <p className={`mt-2 text-sm ${isDark ? 'text-amber-300' : 'text-amber-700'}`} role="alert">
          {limitMessage}
        </p>
      )}

      {files.length > 0 && (
        <ul className="mt-4 grid gap-4 sm:grid-cols-2">
          {files.map((file, index) => (
            <li
              className={`overflow-hidden rounded-2xl border ${
                isDark ? 'border-stone-700 bg-stone-900' : 'border-[#d5e2cf] bg-white'
              }`}
              key={`${file.name}-${file.size}-${file.lastModified}-${index}`}
            >
              <div className={`aspect-[4/3] ${isDark ? 'bg-stone-800' : 'bg-[#e8f0e3]'}`}>
                <PhotoPreview file={file} />
              </div>
              <div className="space-y-3 p-3">
                <p className="truncate text-sm font-medium" title={file.name}>
                  {file.name}
                </p>
                <label className="block text-sm">
                  <span className={isDark ? 'text-stone-300' : 'text-[#456250]'}>Fecha</span>
                  <input
                    aria-label={`Fecha de ${file.name}`}
                    className={`mt-1 w-full rounded-lg border px-3 py-2 ${
                      isDark ? 'border-stone-700 bg-stone-950' : 'border-[#bfd0b8] bg-[#fffef8]'
                    }`}
                    max={todayInputDate()}
                    min="1900-01-01"
                    onChange={(event) =>
                      onChange(
                        files,
                        dates.map((date, dateIndex) =>
                          dateIndex === index ? event.target.value : date,
                        ),
                      )
                    }
                    required
                    type="date"
                    value={dates[index] ?? ''}
                  />
                </label>
                {recognize && (
                  <button
                    className="w-full rounded-lg border border-current px-3 py-2 text-sm font-semibold disabled:opacity-50"
                    disabled={disabled || recognizing}
                    onClick={() => void recognizePhoto(file)}
                    type="button"
                  >
                    Reconocer especie
                  </button>
                )}
                {recognition?.file === file && (
                  <p className="text-sm" role={recognition.error ? 'alert' : 'status'}>
                    {recognition.message}
                  </p>
                )}
                <button
                  aria-label={`Quitar ${file.name}`}
                  className={`w-full rounded-lg border px-3 py-2 text-sm font-semibold ${
                    isDark
                      ? 'border-red-900/80 text-red-300 hover:bg-red-950/50'
                      : 'border-red-200 text-red-700 hover:bg-red-50'
                  }`}
                  onClick={() => removeFile(index)}
                  disabled={disabled || (recognizing && recognition?.file === file)}
                  type="button"
                >
                  Quitar fotografía
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
});
