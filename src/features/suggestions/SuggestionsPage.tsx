import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';

import type { CreateAppSuggestionRequest } from '../../../shared/contracts/app-suggestions';
import {
  MAX_APP_SUGGESTION_BODY_LENGTH,
  MAX_APP_SUGGESTION_TITLE_LENGTH,
} from '../../../shared/contracts/app-suggestions';
import { createAppSuggestion } from '../../api/client';
import { useAuth } from '../auth/useAuth';

const categoryOptions: {
  value: CreateAppSuggestionRequest['category'];
  label: string;
}[] = [
  { value: 'feature', label: 'Nueva función' },
  { value: 'usability', label: 'Facilidad de uso' },
  { value: 'accessibility', label: 'Accesibilidad' },
  { value: 'other', label: 'Otra sugerencia' },
];

export function SuggestionsPage() {
  const { session } = useAuth();
  const [category, setCategory] = useState<CreateAppSuggestionRequest['category']>('feature');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;
    setError(null);
    setSuccess(false);
    setIsSubmitting(true);
    try {
      await createAppSuggestion({ category, title, body }, session.access_token);
      setTitle('');
      setBody('');
      setSuccess(true);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : 'No se ha podido enviar la sugerencia.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen text-[#193c2b]">
      <header className="border-b border-[#cbdcc4]/80 bg-[#f8faf2]/90 backdrop-blur-xl">
        <div className="mx-auto flex min-h-20 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link className="garden-display text-xl font-semibold text-[#183e2a]" to="/">
            Guerrilla <span className="text-[#5d8e53]">Gardens</span>
          </Link>
          <Link
            className="rounded-full border border-[#b9ceb1] bg-white/80 px-4 py-2.5 text-sm font-bold text-[#28563b] transition hover:bg-white"
            to="/"
          >
            Volver al mapa
          </Link>
        </div>
      </header>

      <article className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
        <header className="max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#5e8957]">
            Construyamos en común
          </p>
          <h1 className="garden-display mt-3 text-4xl font-semibold leading-tight text-[#183e2a] sm:text-6xl">
            Sugerencias para mejorar la app
          </h1>
          <p className="mt-6 text-lg leading-8 text-[#4f6858]">
            Comparte una idea, una mejora de accesibilidad o algo que haría Guerrilla Gardens más
            útil. El equipo de administración podrá leerla desde su panel.
          </p>
        </header>

        <form
          className="garden-card mt-10 space-y-6 rounded-[2rem] p-6 sm:p-10"
          onSubmit={(event) => void handleSubmit(event)}
        >
          <label className="block">
            <span className="font-semibold text-[#214b33]">Tipo de sugerencia</span>
            <select
              className="mt-2 min-h-12 w-full rounded-xl border border-[#bfd2b7] bg-white px-4 text-[#193c2b]"
              onChange={(event) =>
                setCategory(event.target.value as CreateAppSuggestionRequest['category'])
              }
              value={category}
            >
              {categoryOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="font-semibold text-[#214b33]">Título</span>
            <input
              className="mt-2 min-h-12 w-full rounded-xl border border-[#bfd2b7] bg-white px-4 text-[#193c2b]"
              maxLength={MAX_APP_SUGGESTION_TITLE_LENGTH}
              minLength={3}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Resume la idea en una frase"
              required
              value={title}
            />
            <span className="mt-1 block text-right text-xs text-[#718075]">
              {title.length}/{MAX_APP_SUGGESTION_TITLE_LENGTH}
            </span>
          </label>

          <label className="block">
            <span className="font-semibold text-[#214b33]">Descripción</span>
            <textarea
              className="mt-2 min-h-44 w-full resize-y rounded-xl border border-[#bfd2b7] bg-white p-4 leading-7 text-[#193c2b]"
              maxLength={MAX_APP_SUGGESTION_BODY_LENGTH}
              minLength={10}
              onChange={(event) => setBody(event.target.value)}
              placeholder="Explica qué cambiarías, para qué serviría y cómo te gustaría que funcionase."
              required
              value={body}
            />
            <span className="mt-1 block text-right text-xs text-[#718075]">
              {body.length}/{MAX_APP_SUGGESTION_BODY_LENGTH}
            </span>
          </label>

          <p className="rounded-xl bg-[#edf4e7] px-4 py-3 text-sm leading-6 text-[#526b59]">
            No incluyas datos personales ni ubicaciones privadas. Para corregir la información de un
            jardín concreto, utiliza “Sugerir cambios” desde su ficha.
          </p>

          {error && (
            <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-700" role="alert">
              {error}
            </p>
          )}
          {success && (
            <p
              className="rounded-xl border border-[#b8d2ae] bg-[#edf6e8] p-4 font-semibold text-[#28563b]"
              role="status"
            >
              Gracias. Tu sugerencia se ha enviado correctamente.
            </p>
          )}

          <button
            className="min-h-12 rounded-xl bg-[#3e7b52] px-6 py-3 font-bold text-white shadow-sm transition hover:bg-[#326b45] disabled:cursor-wait disabled:opacity-70"
            disabled={isSubmitting}
            type="submit"
          >
            {isSubmitting ? 'Enviando…' : 'Enviar sugerencia'}
          </button>
        </form>
      </article>
    </main>
  );
}
