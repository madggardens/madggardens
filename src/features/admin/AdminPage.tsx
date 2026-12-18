import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import {
  getAdminGardens,
  getAdminAppSuggestions,
  getReportedComments,
  getReviewableSuggestions,
  moderateCommentReport,
  moderateGarden,
} from '../../api/client';
import { useAuth } from '../auth/useAuth';

type AdminView = 'pending' | 'garden-suggestions' | 'app-suggestions' | 'reports' | 'all';

const appSuggestionCategoryLabels = {
  feature: 'Nueva función',
  usability: 'Facilidad de uso',
  accessibility: 'Accesibilidad',
  other: 'Otra sugerencia',
} as const;

const moderationLabels = {
  pendiente: 'Pendiente',
  aprobado: 'Publicado',
  rechazado: 'Rechazado',
} as const;

export function AdminPage() {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const [view, setView] = useState<AdminView>('pending');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pendingGardens = useQuery({
    queryKey: ['admin-gardens', 'pendiente', session?.access_token],
    queryFn: () => getAdminGardens(session!.access_token),
    enabled: Boolean(session?.access_token) && view === 'pending',
    retry: false,
  });
  const allGardens = useQuery({
    queryKey: ['admin-gardens', 'all', session?.access_token],
    queryFn: () => getAdminGardens(session!.access_token, 'all'),
    enabled: Boolean(session?.access_token) && view === 'all',
    retry: false,
  });
  const gardenSuggestions = useQuery({
    queryKey: ['review-suggestions', session?.access_token],
    queryFn: () => getReviewableSuggestions(session!.access_token),
    enabled: Boolean(session?.access_token) && view === 'garden-suggestions',
    retry: false,
  });
  const appSuggestions = useQuery({
    queryKey: ['admin-app-suggestions', session?.access_token],
    queryFn: () => getAdminAppSuggestions(session!.access_token),
    enabled: Boolean(session?.access_token) && view === 'app-suggestions',
    retry: false,
  });
  const reports = useQuery({
    queryKey: ['reported-comments', session?.access_token],
    queryFn: () => getReportedComments(session!.access_token),
    enabled: Boolean(session?.access_token) && view === 'reports',
    retry: false,
  });

  async function resolveReport(commentId: string, action: 'dismiss' | 'remove') {
    if (!session) return;
    if (action === 'remove' && !window.confirm('¿Retirar este comentario de la ficha del jardín?'))
      return;
    setError(null);
    setActiveId(commentId);
    try {
      await moderateCommentReport(commentId, { action }, session.access_token);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['reported-comments'] }),
        queryClient.invalidateQueries({ queryKey: ['garden-comments'] }),
      ]);
    } catch (resolveError) {
      setError(
        resolveError instanceof Error
          ? resolveError.message
          : 'No se ha podido resolver la denuncia.',
      );
    } finally {
      setActiveId(null);
    }
  }

  async function applyModeration(
    id: string,
    input: { moderation: 'aprobado' } | { moderation: 'rechazado'; rejectionReason: string },
  ) {
    if (!session) return;
    setError(null);
    setActiveId(id);
    try {
      await moderateGarden(id, input, session.access_token);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-gardens'] }),
        queryClient.invalidateQueries({ queryKey: ['garden', id] }),
        queryClient.invalidateQueries({ queryKey: ['gardens'] }),
      ]);
    } catch (moderationError) {
      setError(
        moderationError instanceof Error
          ? moderationError.message
          : 'No se ha podido moderar la propuesta.',
      );
    } finally {
      setActiveId(null);
    }
  }

  function handleApprove(id: string) {
    if (
      window.confirm('¿Aprobar y publicar esta propuesta? Se procesarán todas sus fotografías.')
    ) {
      void applyModeration(id, { moderation: 'aprobado' });
    }
  }

  function handleReject(id: string) {
    const reason = window.prompt('Motivo del rechazo visible para el propietario:')?.trim();
    if (reason) void applyModeration(id, { moderation: 'rechazado', rejectionReason: reason });
  }

  const gardens = view === 'pending' ? pendingGardens : allGardens;

  return (
    <main className="min-h-screen bg-[#f4f7ed] px-6 py-12 text-[#193c2b]">
      <section className="mx-auto max-w-5xl">
        <Link className="text-sm font-semibold text-[#3e7b52]" to="/cuenta">
          ← Volver a la cuenta
        </Link>
        <h1 className="garden-display mt-6 text-4xl font-semibold">Administración</h1>
        <p className="mt-3 text-[#687d6d]">
          Modera propuestas, revisa sugerencias y gestiona los jardines publicados.
        </p>

        <nav className="mt-8 flex flex-wrap gap-2" aria-label="Secciones de administración">
          {(
            [
              ['pending', 'Pendientes'],
              ['garden-suggestions', 'Cambios en jardines'],
              ['app-suggestions', 'Ideas sobre la app'],
              ['reports', 'Comentarios denunciados'],
              ['all', 'Todos los jardines'],
            ] as const
          ).map(([value, label]) => (
            <button
              aria-current={view === value ? 'page' : undefined}
              className="rounded-full border border-[#b9ceb1] bg-white/80 px-4 py-2 text-sm font-semibold text-[#315642] aria-[current=page]:border-[#3e7b52] aria-[current=page]:bg-[#3e7b52] aria-[current=page]:text-white"
              key={value}
              onClick={() => setView(value)}
              type="button"
            >
              {label}
            </button>
          ))}
        </nav>

        {error && (
          <p
            className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700"
            role="alert"
          >
            {error}
          </p>
        )}

        {view === 'app-suggestions' ? (
          <section className="mt-8" aria-labelledby="app-suggestions-title">
            <h2 className="text-2xl font-semibold" id="app-suggestions-title">
              Ideas sobre la aplicación
            </h2>
            <p className="mt-2 text-sm text-[#687d6d]">
              Sugerencias enviadas por las personas registradas, de más reciente a más antigua.
            </p>
            {appSuggestions.isPending && <p className="mt-5">Cargando sugerencias…</p>}
            {appSuggestions.isError && (
              <p className="mt-5 text-red-700" role="alert">
                No se han podido cargar las sugerencias de la aplicación.
              </p>
            )}
            {appSuggestions.data?.data.length === 0 && (
              <p className="garden-card mt-5 rounded-2xl p-6 text-[#687d6d]">
                Todavía no se ha recibido ninguna sugerencia.
              </p>
            )}
            {appSuggestions.data && appSuggestions.data.data.length > 0 && (
              <ul className="mt-5 space-y-4">
                {appSuggestions.data.data.map((suggestion) => (
                  <li className="garden-card rounded-2xl p-5 sm:p-6" key={suggestion.id}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <span className="rounded-full bg-[#e8f2e1] px-2.5 py-1 text-xs font-semibold text-[#3e6b4a]">
                          {appSuggestionCategoryLabels[suggestion.category]}
                        </span>
                        <h3 className="mt-3 text-lg font-semibold">{suggestion.title}</h3>
                      </div>
                      <p className="text-sm text-[#687d6d]">
                        {new Date(suggestion.createdAt).toLocaleString('es-ES')}
                      </p>
                    </div>
                    <p className="mt-4 whitespace-pre-wrap leading-7 text-[#315642]">
                      {suggestion.body}
                    </p>
                    <p className="mt-4 text-sm text-[#687d6d]">
                      Enviada por{' '}
                      {suggestion.authorNickname ??
                        suggestion.authorEmail ??
                        'una cuenta eliminada'}
                      {suggestion.authorNickname && suggestion.authorEmail
                        ? ` · ${suggestion.authorEmail}`
                        : ''}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : view === 'garden-suggestions' ? (
          <section className="mt-8" aria-labelledby="suggestions-title">
            <h2 className="text-2xl font-semibold" id="suggestions-title">
              Sugerencias pendientes
            </h2>
            {gardenSuggestions.isPending && <p className="mt-5">Cargando sugerencias…</p>}
            {gardenSuggestions.isError && (
              <p className="mt-5 text-red-700" role="alert">
                No tienes permisos de administración o la cola no está disponible.
              </p>
            )}
            {gardenSuggestions.data?.data.length === 0 && (
              <p className="garden-card mt-5 rounded-2xl p-6 text-[#687d6d]">
                No hay sugerencias pendientes.
              </p>
            )}
            {gardenSuggestions.data && gardenSuggestions.data.data.length > 0 && (
              <ul className="mt-5 space-y-3">
                {gardenSuggestions.data.data.map((suggestion) => (
                  <li className="garden-card rounded-2xl p-5" key={suggestion.id}>
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <h3 className="font-semibold">{suggestion.gardenName}</h3>
                        <p className="mt-1 text-sm text-[#687d6d]">
                          {suggestion.photoCount}{' '}
                          {suggestion.photoCount === 1 ? 'fotografía nueva' : 'fotografías nuevas'}
                        </p>
                      </div>
                      <Link
                        className="rounded-xl bg-[#3e7b52] px-4 py-2 text-sm font-semibold text-white"
                        to={`/suggestions/${suggestion.id}`}
                      >
                        Revisar sugerencia
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : view === 'reports' ? (
          <section className="mt-8" aria-labelledby="comment-reports-title">
            <h2 className="text-2xl font-semibold" id="comment-reports-title">
              Comentarios denunciados
            </h2>
            <p className="mt-2 text-sm text-[#687d6d]">
              Revisa las denuncias pendientes y decide si el comentario debe mantenerse o retirarse.
            </p>
            {reports.isPending && <p className="mt-5">Cargando denuncias…</p>}
            {reports.isError && (
              <p className="mt-5 text-red-700" role="alert">
                No se ha podido cargar la cola de denuncias.
              </p>
            )}
            {reports.data?.data.length === 0 && (
              <p className="garden-card mt-5 rounded-2xl p-6 text-[#687d6d]">
                No hay comentarios denunciados pendientes.
              </p>
            )}
            {reports.data && reports.data.data.length > 0 && (
              <ul className="mt-5 space-y-4">
                {reports.data.data.map((report) => (
                  <li className="garden-card rounded-2xl p-5" key={report.commentId}>
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="max-w-2xl">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold">{report.authorNickname}</h3>
                          <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">
                            {report.reportCount}{' '}
                            {report.reportCount === 1 ? 'denuncia' : 'denuncias'}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-[#687d6d]">
                          En {report.gardenName} ·{' '}
                          {new Date(report.commentCreatedAt).toLocaleString('es-ES')}
                        </p>
                        <p className="mt-3 whitespace-pre-wrap leading-7 text-[#315642]">
                          {report.body}
                        </p>
                        <Link
                          className="mt-3 inline-flex text-sm font-semibold text-[#3e7b52]"
                          to={`/gardens/${report.gardenId}`}
                        >
                          Abrir jardín
                        </Link>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          className="rounded-xl border border-[#9fba97] px-4 py-2 text-sm font-semibold text-[#315642] disabled:opacity-50"
                          disabled={activeId !== null}
                          onClick={() => void resolveReport(report.commentId, 'dismiss')}
                          type="button"
                        >
                          Descartar denuncia
                        </button>
                        <button
                          className="rounded-xl border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 disabled:opacity-50"
                          disabled={activeId !== null}
                          onClick={() => void resolveReport(report.commentId, 'remove')}
                          type="button"
                        >
                          {activeId === report.commentId ? 'Procesando…' : 'Retirar comentario'}
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : (
          <section className="mt-8" aria-labelledby="gardens-admin-title">
            <h2 className="text-2xl font-semibold" id="gardens-admin-title">
              {view === 'pending' ? 'Propuestas pendientes' : 'Todos los jardines'}
            </h2>
            {gardens.isPending && <p className="mt-5">Cargando jardines…</p>}
            {gardens.isError && (
              <p className="mt-5 text-red-700" role="alert">
                No tienes permisos de administración o el listado no está disponible.
              </p>
            )}
            {gardens.data?.data.length === 0 && (
              <p className="garden-card mt-5 rounded-2xl p-6 text-[#687d6d]">
                {view === 'pending' ? 'No hay propuestas pendientes.' : 'No hay jardines.'}
              </p>
            )}
            {gardens.data && gardens.data.data.length > 0 && (
              <ul className="mt-5 space-y-3">
                {gardens.data.data.map((garden) => (
                  <li className="garden-card rounded-2xl p-5" key={garden.id}>
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg font-semibold">{garden.name}</h3>
                          <span className="rounded-full bg-[#e8f2e1] px-2.5 py-1 text-xs font-semibold text-[#3e6b4a]">
                            {moderationLabels[garden.moderation]}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-[#687d6d]">
                          Creado el {new Date(garden.createdAt).toLocaleDateString('es-ES')}
                        </p>
                        <Link
                          className="mt-3 inline-flex text-sm font-semibold text-[#3e7b52]"
                          state={{ from: 'admin' }}
                          to={`/gardens/${garden.id}`}
                        >
                          Abrir ficha →
                        </Link>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {view === 'pending' ? (
                          <>
                            <button
                              className="rounded-xl bg-[#3e7b52] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                              disabled={activeId !== null}
                              onClick={() => handleApprove(garden.id)}
                              type="button"
                            >
                              {activeId === garden.id ? 'Procesando…' : 'Aprobar'}
                            </button>
                            <button
                              className="rounded-xl border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 disabled:opacity-50"
                              disabled={activeId !== null}
                              onClick={() => handleReject(garden.id)}
                              type="button"
                            >
                              Rechazar
                            </button>
                          </>
                        ) : (
                          <Link
                            className="rounded-xl bg-amber-400 px-4 py-2 text-sm font-semibold text-stone-950"
                            to={`/admin/gardens/${garden.id}/edit`}
                          >
                            Modificar o eliminar
                          </Link>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </section>
    </main>
  );
}
