import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { MAX_GARDEN_PHOTOS, MAX_SUGGESTION_PHOTOS } from '../../../shared/contracts/gardens';
import { createGardenSuggestion, getGarden, signGardenUpload } from '../../api/client';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/useAuth';
import { useOnlineStatus } from '../connectivity/useOnlineStatus';
import { suggestedPhotoDate, todayInputDate } from './photo-dates';

function SuggestionForm({ gardenId }: { gardenId: string }) {
  const { session } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isOnline = useOnlineStatus();
  const garden = useQuery({
    queryKey: ['garden', gardenId, session?.access_token],
    queryFn: ({ signal }) => getGarden(gardenId, { accessToken: session!.access_token, signal }),
    enabled: Boolean(session?.access_token),
    retry: false,
  });
  const [changeDescription, setChangeDescription] = useState(false);
  const [description, setDescription] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [photoDates, setPhotoDates] = useState<string[]>([]);
  const [error, setError] = useState<string>();
  const [isSaving, setIsSaving] = useState(false);
  const currentPhotoCount = garden.data?.data.photos.length ?? 0;
  const remainingGardenPhotos = Math.max(0, MAX_GARDEN_PHOTOS - currentPhotoCount);
  const availableSuggestionPhotos = Math.min(MAX_SUGGESTION_PHOTOS, remainingGardenPhotos);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!session || !garden.data) return;
    setError(undefined);
    if (!isOnline) {
      setError('Recupera la conexión antes de enviar la sugerencia.');
      return;
    }
    if (!changeDescription && files.length === 0) {
      setError('Propón una nueva descripción o añade alguna fotografía.');
      return;
    }
    if (files.length > availableSuggestionPhotos) {
      setError(
        availableSuggestionPhotos === MAX_SUGGESTION_PHOTOS
          ? `Cada sugerencia puede incluir un máximo de ${MAX_SUGGESTION_PHOTOS} fotografías nuevas.`
          : `Este jardín admite ${availableSuggestionPhotos} fotografía${availableSuggestionPhotos === 1 ? '' : 's'} más antes de alcanzar el máximo de ${MAX_GARDEN_PHOTOS}.`,
      );
      return;
    }
    if (photoDates.length !== files.length || photoDates.some((date) => !date)) {
      setError('Indica la fecha de cada fotografía.');
      return;
    }
    if (
      files.some(
        (file) =>
          !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
          file.size > 10 * 1024 * 1024,
      )
    ) {
      setError('Las fotografías deben ser JPEG, PNG o WebP y ocupar como máximo 10 MiB.');
      return;
    }

    setIsSaving(true);
    try {
      const photoIds: string[] = [];
      for (const [index, file] of files.entries()) {
        const reservation = await signGardenUpload(
          {
            fileName: file.name,
            mimeType: file.type as 'image/jpeg' | 'image/png' | 'image/webp',
            sizeBytes: file.size,
            takenOn: photoDates[index],
          },
          session.access_token,
        );
        const uploaded = await supabase.storage
          .from('garden-originals')
          .uploadToSignedUrl(reservation.data.path, reservation.data.token, file, {
            contentType: file.type,
          });
        if (uploaded.error) throw uploaded.error;
        photoIds.push(reservation.data.photoId);
      }

      const result = await createGardenSuggestion(
        gardenId,
        {
          ...(changeDescription ? { description: description.trim() || null } : {}),
          photoIds,
        },
        session.access_token,
      );
      await queryClient.invalidateQueries({ queryKey: ['my-suggestions'] });
      await queryClient.invalidateQueries({ queryKey: ['review-suggestions'] });
      navigate(`/suggestions/${result.data.id}`, { replace: true });
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : 'No se ha podido enviar la sugerencia.',
      );
      setIsSaving(false);
    }
  }

  if (garden.isPending) return <p role="status">Cargando jardín…</p>;
  if (garden.isError || !garden.data) {
    return <p role="alert">No se ha encontrado el jardín o todavía no es público.</p>;
  }

  return (
    <form className="mt-8 space-y-6" onSubmit={(event) => void handleSubmit(event)}>
      <div className="rounded-2xl border border-[#d5e2cf] bg-white/70 p-5">
        <label className="flex items-start gap-3 font-semibold text-[#28563b]">
          <input
            checked={changeDescription}
            className="mt-1 h-4 w-4"
            onChange={(event) => {
              setChangeDescription(event.target.checked);
              if (event.target.checked && !changeDescription) {
                setDescription(garden.data.data.description ?? '');
              }
            }}
            type="checkbox"
          />
          Proponer una nueva descripción
        </label>
        {changeDescription && (
          <textarea
            className="mt-4 min-h-40 w-full rounded-xl border border-[#bfd0b8] bg-[#fffef8] px-4 py-3 text-[#193c2b]"
            maxLength={2000}
            onChange={(event) => setDescription(event.target.value)}
            value={description}
          />
        )}
      </div>

      <div className="block rounded-2xl border border-[#d5e2cf] bg-white/70 p-5">
        <span className="font-semibold text-[#28563b]">Añadir fotografías</span>
        <input
          accept="image/jpeg,image/png,image/webp"
          aria-label="Añadir fotografías"
          className="mt-3 block w-full text-sm"
          disabled={availableSuggestionPhotos === 0}
          multiple
          onChange={(event) => {
            const selected = Array.from(event.target.files ?? []);
            setFiles(selected);
            setPhotoDates(selected.map(suggestedPhotoDate));
          }}
          type="file"
        />
        <span className="mt-2 block text-sm text-[#687d6d]">
          {availableSuggestionPhotos > 0
            ? `Puedes añadir hasta ${availableSuggestionPhotos} fotografía${availableSuggestionPhotos === 1 ? '' : 's'} en esta sugerencia. El jardín tiene ${currentPhotoCount} de ${MAX_GARDEN_PHOTOS}; las anteriores no se eliminarán.`
            : `Este jardín ya ha alcanzado el máximo de ${MAX_GARDEN_PHOTOS} fotografías. Todavía puedes sugerir una nueva descripción.`}
        </span>
        {files.length > 0 && (
          <div className="mt-4 space-y-3">
            {files.map((file, index) => (
              <label
                className="grid gap-1 text-sm sm:grid-cols-[1fr_auto] sm:items-center"
                key={`${file.name}-${file.lastModified}`}
              >
                <span className="truncate text-[#456250]">{file.name}</span>
                <input
                  aria-label={`Fecha de ${file.name}`}
                  className="rounded-lg border border-[#bfd0b8] bg-[#fffef8] px-3 py-2"
                  max={todayInputDate()}
                  min="1900-01-01"
                  onChange={(event) =>
                    setPhotoDates((current) =>
                      current.map((date, dateIndex) =>
                        dateIndex === index ? event.target.value : date,
                      ),
                    )
                  }
                  required
                  type="date"
                  value={photoDates[index] ?? ''}
                />
              </label>
            ))}
          </div>
        )}
      </div>

      <p className="rounded-xl border border-[#cdddbf] bg-[#eef5e8] p-4 text-sm text-[#456250]">
        El jardín seguirá visible sin cambios mientras su propietario o un administrador revisa la
        sugerencia.
      </p>
      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-700" role="alert">
          {error}
        </p>
      )}
      <button
        className="rounded-xl bg-[#3e7b52] px-6 py-3 font-semibold text-white disabled:opacity-50"
        disabled={isSaving || !isOnline}
        type="submit"
      >
        {isSaving ? 'Enviando…' : 'Enviar sugerencia'}
      </button>
    </form>
  );
}

export function GardenSuggestionPage() {
  const { id = '' } = useParams();
  return (
    <main className="min-h-screen bg-[#f4f7ed] px-6 py-12 text-[#193c2b]">
      <section className="mx-auto max-w-3xl">
        <Link className="text-sm font-semibold text-[#3e7b52]" to={`/gardens/${id}`}>
          ← Volver al jardín
        </Link>
        <h1 className="garden-display mt-6 text-4xl font-semibold">Sugerir una mejora</h1>
        <p className="mt-3 text-[#687d6d]">
          Puedes actualizar la descripción o aportar nuevas fotografías del jardín.
        </p>
        <SuggestionForm gardenId={id} />
      </section>
    </main>
  );
}
