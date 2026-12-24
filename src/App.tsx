import { useQuery } from '@tanstack/react-query';
import { lazy, Suspense, useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';

import { healthResponseSchema } from '../shared/contracts/health';
import { GoogleAnalytics } from './features/analytics/GoogleAnalytics';
import { AchievementNotices } from './features/achievements/AchievementNotices';
import { CommunityAchievementProfile } from './features/achievements/CommunityAchievementProfile';
import { RequireAuth } from './features/auth/RequireAuth';
import { useAuth } from './features/auth/useAuth';
import { ConnectivityBanner } from './features/connectivity/ConnectivityBanner';
import { SiteFooter } from './features/layout/SiteFooter';
import { PrivacyPreferences } from './features/privacy/PrivacyPreferences';
import { readPrivacyPreferences } from './features/privacy/privacy-preferences-store';
import { Seo } from './features/seo/Seo';

const AccountPage = lazy(() =>
  import('./features/auth/AccountPage').then((module) => ({ default: module.AccountPage })),
);
const AboutPage = lazy(() =>
  import('./features/about/AboutPage').then((module) => ({ default: module.AboutPage })),
);
const AdminPage = lazy(() =>
  import('./features/admin/AdminPage').then((module) => ({ default: module.AdminPage })),
);
const AdminGardenEditPage = lazy(() =>
  import('./features/admin/AdminGardenEditPage').then((module) => ({
    default: module.AdminGardenEditPage,
  })),
);
const AuthPage = lazy(() =>
  import('./features/auth/AuthPage').then((module) => ({ default: module.AuthPage })),
);
const CreateGardenPage = lazy(() =>
  import('./features/gardens/CreateGardenPage').then((module) => ({
    default: module.CreateGardenPage,
  })),
);
const EditGardenPage = lazy(() =>
  import('./features/gardens/EditGardenPage').then((module) => ({
    default: module.EditGardenPage,
  })),
);
const GardenSuggestionPage = lazy(() =>
  import('./features/gardens/GardenSuggestionPage').then((module) => ({
    default: module.GardenSuggestionPage,
  })),
);
const GardenHistoryPage = lazy(() =>
  import('./features/gardens/GardenHistoryPage').then((module) => ({
    default: module.GardenHistoryPage,
  })),
);
const SuggestionDetailPage = lazy(() =>
  import('./features/gardens/SuggestionDetailPage').then((module) => ({
    default: module.SuggestionDetailPage,
  })),
);
const GardenDetailPage = lazy(() =>
  import('./features/map/GardenDetailPage').then((module) => ({
    default: module.GardenDetailPage,
  })),
);
const GardenMapPage = lazy(() =>
  import('./features/map/GardenMapPage').then((module) => ({ default: module.GardenMapPage })),
);
const LegalPage = lazy(() =>
  import('./features/legal/LegalPage').then((module) => ({ default: module.LegalPage })),
);
const SuggestionsPage = lazy(() =>
  import('./features/suggestions/SuggestionsPage').then((module) => ({
    default: module.SuggestionsPage,
  })),
);

async function getHealth() {
  const response = await fetch('/api/health', {
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(`Health check failed with status ${response.status}`);
  }

  return healthResponseSchema.parse(await response.json());
}

function HomePage() {
  const { user, isLoading } = useAuth();
  const health = useQuery({
    queryKey: ['health'],
    queryFn: getHealth,
  });

  const status = health.isPending
    ? 'Comprobando API…'
    : health.isError
      ? 'App inactiva'
      : 'App activa';

  return (
    <main className="min-h-screen text-[#193c2b]">
      <header className="sticky top-0 z-[900] border-b border-[#cbdcc4]/80 bg-[#f8faf2]/90 backdrop-blur-xl">
        <div className="mx-auto flex min-h-20 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link className="group flex items-center gap-3" to="/">
            <img
              alt=""
              aria-hidden="true"
              className="h-11 w-11 rounded-xl object-cover shadow-sm transition group-hover:rotate-3"
              src="/guerrilla-gardens-logo-simple.png"
            />
            <span>
              <h1
                aria-label="Guerrilla Gardens"
                className="garden-display whitespace-nowrap text-xl font-semibold leading-none text-[#183e2a] sm:text-2xl"
              >
                Guerrilla <span className="text-[#5d8e53]">Gardens</span>
                <span className="sr-only"> Madrid</span>
              </h1>
              <span className="mt-1 block whitespace-nowrap text-[9px] font-semibold uppercase tracking-[0.11em] text-[#728373] sm:text-xs sm:tracking-[0.16em]">
                Jardines urbanos de Madrid
              </span>
            </span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <div
              className="hidden items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold text-[#587060] sm:inline-flex"
              role="status"
              aria-live="polite"
              title={status}
            >
              <span
                className={`h-2 w-2 rounded-full ${health.isSuccess ? 'bg-[#5c9a65]' : 'bg-amber-400'}`}
                aria-hidden="true"
              />
              {status}
            </div>

            <details className="account-menu relative">
              <summary className="flex cursor-pointer items-center gap-2 rounded-full border border-[#b9ceb1] bg-white/80 px-4 py-2.5 text-sm font-bold text-[#28563b] shadow-sm transition hover:border-[#83a77b] hover:bg-white">
                <span aria-hidden="true">☰</span>
                Menú
                <span className="menu-chevron text-xs" aria-hidden="true">
                  ▾
                </span>
              </summary>
              <nav
                className="account-menu__panel absolute right-0 mt-3 w-64 overflow-hidden rounded-2xl border border-[#d2e0cc] bg-[#fffef9] p-2 shadow-2xl shadow-[#294a31]/15"
                aria-label="Menú principal"
              >
                <Link
                  className="flex items-center gap-3 rounded-xl px-3 py-3 font-semibold text-[#315642] transition hover:bg-[#f1f5eb]"
                  to="/que-es"
                >
                  ¿Qué es Guerrilla Gardens?
                </Link>
                <div className="my-2 border-t border-[#e1eadc]" />
                <p className="px-3 pb-2 pt-2 text-xs font-bold uppercase tracking-[0.16em] text-[#7a897b]">
                  {user ? 'Tu espacio' : 'Participa'}
                </p>
                {!isLoading && user ? (
                  <>
                    <Link
                      aria-label="Proponer un jardín"
                      className="flex items-center gap-3 rounded-xl bg-[#e8f2e1] px-3 py-3 font-semibold text-[#28563b] transition hover:bg-[#dcebd2]"
                      to="/gardens/new"
                    >
                      <span aria-hidden="true">＋</span> Proponer jardín
                    </Link>
                    <Link
                      aria-label="Abrir mi cuenta"
                      className="mt-1 flex items-center gap-3 rounded-xl px-3 py-3 font-medium text-[#456250] transition hover:bg-[#f1f5eb]"
                      to="/cuenta"
                    >
                      <span aria-hidden="true">♙</span> Mi cuenta
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      aria-label="Iniciar sesión"
                      className="flex items-center gap-3 rounded-xl bg-[#3e7b52] px-3 py-3 font-semibold text-white transition hover:bg-[#326b45]"
                      to="/acceso"
                    >
                      <span aria-hidden="true">→</span> Iniciar sesión
                    </Link>
                    <Link
                      aria-label="Crear una cuenta"
                      className="mt-1 flex items-center gap-3 rounded-xl px-3 py-3 font-medium text-[#456250] transition hover:bg-[#f1f5eb]"
                      to="/registro"
                    >
                      <span aria-hidden="true">＋</span> Crear cuenta
                    </Link>
                  </>
                )}
              </nav>
            </details>
          </div>
        </div>
      </header>

      <Suspense
        fallback={
          <p className="px-6 py-12 text-[#687d6d]" role="status">
            Cargando mapa…
          </p>
        }
      >
        <GardenMapPage />
      </Suspense>

      <section
        aria-labelledby="madrid-gardens-title"
        className="mx-auto max-w-7xl px-5 pb-16 sm:px-6"
      >
        <div className="garden-card grid gap-8 rounded-[2rem] p-7 sm:p-10 lg:grid-cols-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#5e8957]">
              Ecología urbana y comunidad
            </p>
            <h2
              className="garden-display mt-3 text-3xl font-semibold text-[#214b33]"
              id="madrid-gardens-title"
            >
              Mapa de jardines de guerrilla y jardines vecinales de Madrid
            </h2>
            <p className="mt-5 leading-7 text-[#526b59]">
              Guerrilla Gardens es un mapa colaborativo de jardines urbanos de Madrid. Reúne
              iniciativas de jardinería de guerrilla, alcorques cuidados por vecinos, parterres y
              otros pequeños espacios verdes comunitarios para hacerlos visibles y facilitar su
              cuidado.
            </p>
          </div>
          <div className="space-y-4 leading-7 text-[#526b59]">
            <p>
              Explora el mapa para encontrar jardines vecinales cerca de ti, conocer su estado y
              descubrir qué necesitan. Si conoces un rincón verde que no aparece, puedes proponerlo
              para que la comunidad lo revise y lo añada.
            </p>
            <p>
              El proyecto cubre el municipio de Madrid y busca conectar a personas interesadas en la
              biodiversidad, los huertos urbanos, la renaturalización y el cuidado comunitario de
              los barrios.
            </p>
            <Link
              className="inline-flex font-bold text-[#356c49] underline decoration-[#9fbe97] underline-offset-4 transition hover:text-[#214b33]"
              to="/que-es"
            >
              Qué es la jardinería de guerrilla y cómo participar
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}

function NotFoundPage() {
  return (
    <main className="grid min-h-[70vh] place-items-center px-6 text-center text-[#193c2b]">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#5e8957]">Error 404</p>
        <h1 className="garden-display mt-3 text-4xl font-semibold text-[#214b33]">
          Página no encontrada
        </h1>
        <p className="mt-4 text-[#526b59]">
          La dirección solicitada no existe o ya no está disponible.
        </p>
        <Link
          className="mt-7 inline-flex rounded-full bg-[#3e7b52] px-6 py-3 font-bold text-white transition hover:bg-[#326b45]"
          to="/"
        >
          Volver al mapa de jardines
        </Link>
      </div>
    </main>
  );
}

export function App() {
  const [privacyOpen, setPrivacyOpen] = useState(() => readPrivacyPreferences() === null);

  return (
    <div className="botanical-shell min-h-screen">
      <img alt="" aria-hidden="true" className="corner-branch" src="/olive-branch.svg" />
      <img alt="" aria-hidden="true" className="bottom-garden" src="/bottom-garden.svg" />
      <div className="app-content min-h-screen">
        <Seo />
        <GoogleAnalytics />
        <ConnectivityBanner />
        <AchievementNotices paused={privacyOpen} />
        <Suspense
          fallback={
            <main className="grid min-h-screen place-items-center text-stone-300">
              <p role="status">Cargando…</p>
            </main>
          }
        >
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/acceso" element={<AuthPage mode="login" />} />
            <Route path="/registro" element={<AuthPage mode="register" />} />
            <Route path="/que-es" element={<AboutPage />} />
            <Route
              path="/perfil/:id"
              element={
                <RequireAuth>
                  <CommunityAchievementProfile />
                </RequireAuth>
              }
            />
            <Route
              path="/sugerencias"
              element={
                <RequireAuth>
                  <SuggestionsPage />
                </RequireAuth>
              }
            />
            <Route path="/aviso-legal" element={<LegalPage kind="legal" />} />
            <Route path="/privacidad" element={<LegalPage kind="privacy" />} />
            <Route path="/cookies" element={<LegalPage kind="cookies" />} />
            <Route
              path="/gardens/:id"
              element={
                <RequireAuth>
                  <GardenDetailPage />
                </RequireAuth>
              }
            />
            <Route
              path="/gardens/:id/history"
              element={
                <RequireAuth>
                  <GardenHistoryPage />
                </RequireAuth>
              }
            />
            <Route
              path="/gardens/:id/edit"
              element={
                <RequireAuth>
                  <EditGardenPage />
                </RequireAuth>
              }
            />
            <Route
              path="/gardens/:id/suggest"
              element={
                <RequireAuth>
                  <GardenSuggestionPage />
                </RequireAuth>
              }
            />
            <Route
              path="/suggestions/:id"
              element={
                <RequireAuth>
                  <SuggestionDetailPage />
                </RequireAuth>
              }
            />
            <Route
              path="/gardens/new"
              element={
                <RequireAuth>
                  <CreateGardenPage />
                </RequireAuth>
              }
            />
            <Route
              path="/cuenta"
              element={
                <RequireAuth>
                  <AccountPage />
                </RequireAuth>
              }
            />
            <Route
              path="/admin"
              element={
                <RequireAuth>
                  <AdminPage />
                </RequireAuth>
              }
            />
            <Route
              path="/admin/gardens/:id/edit"
              element={
                <RequireAuth>
                  <AdminGardenEditPage />
                </RequireAuth>
              }
            />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
        <SiteFooter />
        <PrivacyPreferences onOpenChange={setPrivacyOpen} />
      </div>
    </div>
  );
}
