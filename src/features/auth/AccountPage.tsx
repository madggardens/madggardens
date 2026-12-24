import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import {
  deleteAccount,
  getCurrentUser,
  getMyGardens,
  getMySuggestions,
  getReviewableSuggestions,
  updateProfile,
} from '../../api/client';
import { MAX_NICKNAME_LENGTH } from '../../../shared/contracts/comments';
import { supabase } from '../../lib/supabase';
import {
  ACCOUNT_DELETION_CONFIRMATION,
  confirmsAccountDeletion,
} from './account-deletion-confirmation';
import { useAuth } from './useAuth';
import { ProfileAchievements } from '../achievements/ProfileAchievements';

export function AccountPage() {
  const { session, signOut } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [deleteError, setDeleteError] = useState<string>();
  const [nickname, setNickname] = useState('');
  const [profileMessage, setProfileMessage] = useState<string>();
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const currentUser = useQuery({
    queryKey: ['current-user', session?.access_token],
    queryFn: () => getCurrentUser(session!.access_token),
    enabled: Boolean(session?.access_token),
    retry: false,
  });
  const gardens = useQuery({
    queryKey: ['my-gardens', session?.access_token],
    queryFn: () => getMyGardens(session!.access_token),
    enabled: Boolean(session?.access_token),
    retry: false,
  });
  const mySuggestions = useQuery({
    queryKey: ['my-suggestions', session?.access_token],
    queryFn: () => getMySuggestions(session!.access_token),
    enabled: Boolean(session?.access_token),
    retry: false,
  });
  const reviewSuggestions = useQuery({
    queryKey: ['review-suggestions', session?.access_token],
    queryFn: () => getReviewableSuggestions(session!.access_token),
    enabled: Boolean(session?.access_token),
    retry: false,
  });

  async function handleSignOut() {
    await signOut();
    navigate('/', { replace: true });
  }

  async function handleProfileSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!session) return;
    setProfileMessage(undefined);
    setIsSavingProfile(true);
    try {
      await updateProfile({ nickname }, session.access_token);
      await queryClient.invalidateQueries({ queryKey: ['current-user'] });
      setProfileMessage('Nick actualizado. El cambio ya aparece en todos tus comentarios.');
    } catch (error) {
      setProfileMessage(
        error instanceof Error ? error.message : 'No se ha podido guardar el nick.',
      );
    } finally {
      setIsSavingProfile(false);
    }
  }

  async function handleDeleteAccount() {
    if (!session) return;
    const confirmation = window.prompt(
      `Esta acción elimina tu cuenta y tus propuestas privadas. Los jardines aprobados se conservarán sin asociación a tu usuario. Escribe exactamente “${ACCOUNT_DELETION_CONFIRMATION}” para continuar.`,
    );
    if (!confirmsAccountDeletion(confirmation)) return;

    setDeleteError(undefined);
    setIsDeletingAccount(true);
    try {
      await deleteAccount(session.access_token);
      navigate('/', { replace: true });
      await supabase.auth.signOut({ scope: 'local' });
    } catch {
      setDeleteError('No se ha podido eliminar la cuenta. Inténtalo de nuevo.');
      setIsDeletingAccount(false);
    }
  }

  return (
    <main className="min-h-screen bg-stone-950 px-6 py-12 text-stone-100">
      <section className="mx-auto max-w-2xl">
        <Link className="text-sm text-lime-400 hover:text-lime-300" to="/">
          ← Volver al inicio
        </Link>
        <h1 className="mt-6 text-4xl font-semibold">Tu cuenta</h1>

        <div className="mt-8 rounded-2xl border border-stone-800 bg-stone-900 p-6">
          {currentUser.isPending && <p role="status">Validando sesión con la API…</p>}
          {currentUser.isError && (
            <p className="text-red-300" role="alert">
              No se ha podido validar la sesión con la API.
            </p>
          )}
          {currentUser.data && (
            <>
              <dl className="grid gap-4 sm:grid-cols-[9rem_1fr]">
                <dt className="text-stone-400">Correo</dt>
                <dd>{currentUser.data.data.email}</dd>
                <dt className="text-stone-400">Rol</dt>
                <dd>{currentUser.data.data.role === 'admin' ? 'Administrador' : 'Usuario'}</dd>
              </dl>
              <form
                className="mt-6 border-t border-stone-800 pt-6"
                onSubmit={(event) => void handleProfileSubmit(event)}
              >
                <label className="block">
                  <span className="text-sm font-semibold">Nick público</span>
                  <input
                    className="mt-2 w-full rounded-xl border border-stone-700 bg-stone-950 px-4 py-3"
                    maxLength={MAX_NICKNAME_LENGTH}
                    onChange={(event) => setNickname(event.target.value)}
                    placeholder={currentUser.data.data.nickname ?? 'Elige un nick para comentar'}
                    required
                    value={nickname}
                  />
                </label>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <button
                    className="rounded-xl bg-lime-400 px-4 py-2 text-sm font-semibold text-stone-950 disabled:opacity-50"
                    disabled={isSavingProfile}
                    type="submit"
                  >
                    {isSavingProfile
                      ? 'Guardando…'
                      : currentUser.data.data.nickname
                        ? 'Cambiar nick'
                        : 'Guardar nick'}
                  </button>
                  {currentUser.data.data.nickname && (
                    <span className="text-sm text-stone-400">
                      Actual: {currentUser.data.data.nickname}
                    </span>
                  )}
                </div>
                {profileMessage && (
                  <p className="mt-3 text-sm text-stone-300" role="status">
                    {profileMessage}
                  </p>
                )}
              </form>
              {currentUser.data.data.role === 'admin' && (
                <Link
                  className="mt-6 inline-flex rounded-xl bg-amber-400 px-4 py-2 text-sm font-semibold text-stone-950"
                  to="/admin"
                >
                  Abrir moderación
                </Link>
              )}
            </>
          )}
        </div>

        <ProfileAchievements nickname={currentUser.data?.data.nickname} />

        <section className="mt-10" aria-labelledby="my-gardens-title">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-2xl font-semibold" id="my-gardens-title">
              Mis propuestas
            </h2>
            <Link
              className="rounded-xl bg-lime-400 px-4 py-2 text-sm font-semibold text-stone-950"
              to="/gardens/new"
            >
              Nueva propuesta
            </Link>
          </div>
          {gardens.isPending && (
            <p className="mt-5 text-stone-400" role="status">
              Cargando propuestas…
            </p>
          )}
          {gardens.isError && (
            <p className="mt-5 text-red-300" role="alert">
              No se han podido cargar tus propuestas.
            </p>
          )}
          {gardens.data?.data.length === 0 && (
            <p className="mt-5 rounded-2xl border border-stone-800 bg-stone-900 p-6 text-stone-400">
              Todavía no has enviado ninguna propuesta.
            </p>
          )}
          {gardens.data && gardens.data.data.length > 0 && (
            <ul className="mt-5 space-y-3">
              {gardens.data.data.map((garden) => (
                <li
                  className="rounded-2xl border border-stone-800 bg-stone-900 p-5"
                  key={garden.id}
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <h3 className="font-semibold">{garden.name}</h3>
                      <p className="mt-1 text-sm text-stone-400">
                        {garden.moderation === 'pendiente'
                          ? 'Pendiente de revisión'
                          : garden.moderation === 'aprobado'
                            ? 'Aprobada'
                            : 'Rechazada'}
                      </p>
                      {garden.rejectionReason && (
                        <p className="mt-2 text-sm text-red-300">{garden.rejectionReason}</p>
                      )}
                    </div>
                    <Link
                      className="text-sm font-semibold text-lime-400"
                      to={`/gardens/${garden.id}`}
                    >
                      Ver y editar →
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="mt-10" aria-labelledby="received-suggestions-title">
          <h2 className="text-2xl font-semibold" id="received-suggestions-title">
            Sugerencias recibidas
          </h2>
          {reviewSuggestions.isPending && <p className="mt-5 text-stone-400">Cargando…</p>}
          {reviewSuggestions.isError && (
            <p className="mt-5 text-red-300">No se han podido cargar las sugerencias.</p>
          )}
          {reviewSuggestions.data?.data.length === 0 && (
            <p className="mt-5 rounded-2xl border border-stone-800 bg-stone-900 p-6 text-stone-400">
              No tienes sugerencias pendientes de revisión.
            </p>
          )}
          {reviewSuggestions.data && reviewSuggestions.data.data.length > 0 && (
            <ul className="mt-5 space-y-3">
              {reviewSuggestions.data.data.map((suggestion) => (
                <li
                  className="rounded-2xl border border-stone-800 bg-stone-900 p-5"
                  key={suggestion.id}
                >
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h3 className="font-semibold">{suggestion.gardenName}</h3>
                      <p className="mt-1 text-sm text-stone-400">
                        {suggestion.photoCount}{' '}
                        {suggestion.photoCount === 1 ? 'fotografía nueva' : 'fotografías nuevas'}
                      </p>
                    </div>
                    <Link
                      className="text-sm font-semibold text-lime-400"
                      to={`/suggestions/${suggestion.id}`}
                    >
                      Revisar →
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="mt-10" aria-labelledby="my-suggestions-title">
          <h2 className="text-2xl font-semibold" id="my-suggestions-title">
            Mis sugerencias
          </h2>
          {mySuggestions.isPending && <p className="mt-5 text-stone-400">Cargando…</p>}
          {mySuggestions.isError && (
            <p className="mt-5 text-red-300">No se han podido cargar tus sugerencias.</p>
          )}
          {mySuggestions.data?.data.length === 0 && (
            <p className="mt-5 rounded-2xl border border-stone-800 bg-stone-900 p-6 text-stone-400">
              Todavía no has enviado ninguna sugerencia.
            </p>
          )}
          {mySuggestions.data && mySuggestions.data.data.length > 0 && (
            <ul className="mt-5 space-y-3">
              {mySuggestions.data.data.map((suggestion) => (
                <li
                  className="rounded-2xl border border-stone-800 bg-stone-900 p-5"
                  key={suggestion.id}
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <h3 className="font-semibold">{suggestion.gardenName}</h3>
                      <p className="mt-1 text-sm text-stone-400">
                        {suggestion.status === 'pendiente'
                          ? 'Pendiente de revisión'
                          : suggestion.status === 'procesando'
                            ? 'Procesando fotografías'
                            : suggestion.status === 'aprobada'
                              ? 'Aprobada'
                              : 'Rechazada'}
                      </p>
                      {suggestion.rejectionReason && (
                        <p className="mt-2 text-sm text-red-300">{suggestion.rejectionReason}</p>
                      )}
                    </div>
                    <Link
                      className="text-sm font-semibold text-lime-400"
                      to={`/suggestions/${suggestion.id}`}
                    >
                      Ver sugerencia →
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <button
          className="mt-6 rounded-xl border border-stone-700 px-4 py-2 text-sm font-medium hover:border-stone-500"
          onClick={() => void handleSignOut()}
          type="button"
        >
          Cerrar sesión
        </button>

        <section
          className="mt-12 border-t border-stone-800 pt-8"
          aria-labelledby="delete-account-title"
        >
          <h2 className="text-xl font-semibold text-red-300" id="delete-account-title">
            Eliminar cuenta
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-stone-400">
            Se eliminarán tus propuestas pendientes o rechazadas y sus fotografías privadas. Los
            jardines ya aprobados seguirán publicados, pero dejarán de estar asociados a tu cuenta.
            Tus comentarios se conservarán de forma anónima para no romper las conversaciones.
          </p>
          <p className="mt-3 max-w-xl text-sm font-semibold text-red-300">
            Para confirmar tendrás que escribir “{ACCOUNT_DELETION_CONFIRMATION}”.
          </p>
          {deleteError && (
            <p className="mt-4 text-sm text-red-300" role="alert">
              {deleteError}
            </p>
          )}
          <button
            className="mt-5 rounded-xl border border-red-900 px-4 py-2 text-sm font-semibold text-red-300 disabled:opacity-50"
            disabled={isDeletingAccount}
            onClick={() => void handleDeleteAccount()}
            type="button"
          >
            {isDeletingAccount ? 'Eliminando cuenta…' : 'Eliminar mi cuenta'}
          </button>
        </section>
      </section>
    </main>
  );
}
