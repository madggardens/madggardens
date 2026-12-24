import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { AchievementBadge } from '../achievements/AchievementBadge';
import { useState } from 'react';
import type { FormEvent } from 'react';

import {
  MAX_COMMENT_LENGTH,
  MAX_NICKNAME_LENGTH,
  type GardenComment,
} from '../../../shared/contracts/comments';
import {
  createGardenComment,
  getCurrentUser,
  getGardenComments,
  reportGardenComment,
  updateProfile,
} from '../../api/client';
import { useAuth } from '../auth/useAuth';

export function GardenComments({ gardenId }: { gardenId: string }) {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const [body, setBody] = useState('');
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [reportingId, setReportingId] = useState<string>();
  const [replyingToId, setReplyingToId] = useState<string>();
  const [replyBody, setReplyBody] = useState('');
  const comments = useQuery({
    queryKey: ['garden-comments', gardenId, session?.access_token],
    queryFn: ({ signal }) => getGardenComments(gardenId, session!.access_token, signal),
    enabled: Boolean(session?.access_token),
    retry: false,
  });
  const currentUser = useQuery({
    queryKey: ['current-user', session?.access_token],
    queryFn: () => getCurrentUser(session!.access_token),
    enabled: Boolean(session?.access_token),
    retry: false,
  });

  async function publish(commentBody: string, parentCommentId?: string) {
    if (!session) return;
    setError(undefined);
    setIsSubmitting(true);
    try {
      if (!currentUser.data?.data.nickname) {
        await updateProfile({ nickname }, session.access_token);
        await queryClient.invalidateQueries({ queryKey: ['current-user'] });
      }
      await createGardenComment(
        gardenId,
        { body: commentBody, ...(parentCommentId ? { parentCommentId } : {}) },
        session.access_token,
      );
      if (parentCommentId) {
        setReplyBody('');
        setReplyingToId(undefined);
      } else {
        setBody('');
      }
      await queryClient.invalidateQueries({ queryKey: ['garden-comments', gardenId] });
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : parentCommentId
            ? 'No se ha podido publicar la respuesta.'
            : 'No se ha podido publicar el comentario.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void publish(body);
  }

  function submitReply(event: FormEvent, parentCommentId: string) {
    event.preventDefault();
    void publish(replyBody, parentCommentId);
  }

  async function report(commentId: string) {
    if (
      !session ||
      !window.confirm('¿Quieres denunciar este comentario para que lo revise un administrador?')
    )
      return;
    setError(undefined);
    setReportingId(commentId);
    try {
      await reportGardenComment(commentId, session.access_token);
      await queryClient.invalidateQueries({ queryKey: ['garden-comments', gardenId] });
    } catch (reportError) {
      setError(
        reportError instanceof Error ? reportError.message : 'No se ha podido enviar la denuncia.',
      );
    } finally {
      setReportingId(undefined);
    }
  }

  const allComments = comments.data?.data ?? [];
  const rootComments = allComments.filter((comment) => comment.parentCommentId === null);
  const repliesByParent = new Map<string, GardenComment[]>();
  for (const comment of allComments) {
    if (!comment.parentCommentId) continue;
    const replies = repliesByParent.get(comment.parentCommentId) ?? [];
    replies.push(comment);
    repliesByParent.set(comment.parentCommentId, replies);
  }

  function commentHeader(comment: GardenComment, isReply = false) {
    return (
      <>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="flex flex-wrap items-center gap-1.5 font-semibold text-[#28563b]">
              {comment.authorId ? (
                <Link className="hover:underline" to={`/perfil/${comment.authorId}`}>
                  {comment.nickname}
                </Link>
              ) : (
                comment.nickname
              )}
              {comment.featuredAchievement && (
                <AchievementBadge badge={comment.featuredAchievement} />
              )}
              {comment.isOwn && <span className="ml-2 text-sm font-normal text-[#78907b]">Tú</span>}
            </p>
            <time className="text-sm text-[#78907b]" dateTime={comment.createdAt}>
              {new Date(comment.createdAt).toLocaleString('es-ES', {
                dateStyle: 'medium',
                timeStyle: 'short',
              })}
            </time>
          </div>
          <div className="flex items-center gap-3">
            {!isReply && (
              <button
                className="text-sm font-semibold text-[#3e7b52]"
                onClick={() => {
                  setReplyingToId((current) => (current === comment.id ? undefined : comment.id));
                  setReplyBody('');
                  setError(undefined);
                }}
                type="button"
              >
                {replyingToId === comment.id ? 'Cancelar' : 'Responder'}
              </button>
            )}
            {!comment.isOwn && (
              <button
                className="text-sm font-semibold text-[#7b6658] disabled:opacity-50"
                disabled={comment.reportedByViewer || reportingId === comment.id}
                onClick={() => void report(comment.id)}
                type="button"
              >
                {comment.reportedByViewer
                  ? 'Denunciado'
                  : reportingId === comment.id
                    ? 'Enviando…'
                    : 'Denunciar'}
              </button>
            )}
          </div>
        </div>
        <p className="mt-3 whitespace-pre-wrap leading-7 text-[#456250]">{comment.body}</p>
      </>
    );
  }

  return (
    <section
      className="mt-8 rounded-3xl border border-[#d7e3cf] bg-[#fffef9] p-6 text-[#193c2b] sm:p-8"
      aria-labelledby="comments-title"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.14em] text-[#6d846f]">Comunidad</p>
          <h2 className="garden-display mt-1 text-2xl font-semibold" id="comments-title">
            Comentarios
          </h2>
        </div>
        <span className="rounded-full bg-[#e8f2e1] px-3 py-1 text-sm font-semibold text-[#3e6b4a]">
          {comments.data?.data.length ?? 0}
        </span>
      </div>

      <form
        className="mt-6 rounded-2xl border border-[#d5e2cf] bg-[#f4f7ed] p-4"
        onSubmit={(event) => void submit(event)}
      >
        {!currentUser.isPending && !currentUser.data?.data.nickname && (
          <label className="mb-4 block">
            <span className="text-sm font-semibold">Elige tu nick público</span>
            <input
              className="mt-2 w-full rounded-xl border border-[#bfd0b8] bg-white px-4 py-3"
              maxLength={MAX_NICKNAME_LENGTH}
              onChange={(event) => setNickname(event.target.value)}
              placeholder="Por ejemplo, JardineraLavapiés"
              required
              value={nickname}
            />
            <span className="mt-1 block text-sm text-[#687d6d]">
              Se usará en todos tus comentarios y podrás cambiarlo desde tu cuenta.
            </span>
            <span className="mt-1 block text-sm text-[#78907b]">
              Entre 2 y 30 caracteres: letras, números, espacios, puntos o guiones.
            </span>
          </label>
        )}
        <label className="block">
          <span className="text-sm font-semibold">Escribe un comentario</span>
          <textarea
            className="mt-2 min-h-28 w-full rounded-xl border border-[#bfd0b8] bg-white px-4 py-3"
            maxLength={MAX_COMMENT_LENGTH}
            onChange={(event) => setBody(event.target.value)}
            placeholder="Comparte una actualización o información útil sobre este jardín."
            required
            value={body}
          />
        </label>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm text-[#687d6d]">
            {body.length}/{MAX_COMMENT_LENGTH}
          </span>
          <button
            className="rounded-xl bg-[#3e7b52] px-5 py-2.5 font-semibold text-white disabled:opacity-50"
            disabled={isSubmitting || currentUser.isPending}
            type="submit"
          >
            {isSubmitting ? 'Publicando…' : 'Publicar comentario'}
          </button>
        </div>
      </form>

      {error && (
        <p
          className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700"
          role="alert"
        >
          {error}
        </p>
      )}
      {comments.isPending && (
        <p className="mt-6 text-[#687d6d]" role="status">
          Cargando comentarios…
        </p>
      )}
      {comments.isError && (
        <p className="mt-6 text-red-700" role="alert">
          No se han podido cargar los comentarios.
        </p>
      )}
      {comments.data?.data.length === 0 && (
        <p className="mt-6 text-[#687d6d]">
          Todavía no hay comentarios. Sé la primera persona en compartir una actualización.
        </p>
      )}
      {comments.data && comments.data.data.length > 0 && (
        <ul className="mt-6 space-y-4">
          {rootComments.map((comment) => (
            <li className="rounded-2xl border border-[#dce7d7] bg-white p-5" key={comment.id}>
              {commentHeader(comment)}

              {(repliesByParent.get(comment.id)?.length ?? 0) > 0 && (
                <ul className="mt-4 space-y-3 border-l-2 border-[#cbdcc4] pl-4 sm:ml-4 sm:pl-5">
                  {repliesByParent.get(comment.id)!.map((reply) => (
                    <li className="rounded-2xl bg-[#f6f8f1] p-4" key={reply.id}>
                      {commentHeader(reply, true)}
                    </li>
                  ))}
                </ul>
              )}

              {replyingToId === comment.id && (
                <form
                  className="mt-4 rounded-2xl border border-[#d5e2cf] bg-[#f4f7ed] p-4"
                  onSubmit={(event) => submitReply(event, comment.id)}
                >
                  {!currentUser.isPending && !currentUser.data?.data.nickname && (
                    <label className="mb-3 block">
                      <span className="text-sm font-semibold">Elige tu nick público</span>
                      <input
                        className="mt-2 w-full rounded-xl border border-[#bfd0b8] bg-white px-4 py-3"
                        maxLength={MAX_NICKNAME_LENGTH}
                        onChange={(event) => setNickname(event.target.value)}
                        required
                        value={nickname}
                      />
                    </label>
                  )}
                  <label className="block">
                    <span className="text-sm font-semibold">Responder a {comment.nickname}</span>
                    <textarea
                      autoFocus
                      className="mt-2 min-h-24 w-full rounded-xl border border-[#bfd0b8] bg-white px-4 py-3"
                      maxLength={MAX_COMMENT_LENGTH}
                      onChange={(event) => setReplyBody(event.target.value)}
                      placeholder="Escribe una respuesta."
                      required
                      value={replyBody}
                    />
                  </label>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-sm text-[#687d6d]">
                      {replyBody.length}/{MAX_COMMENT_LENGTH}
                    </span>
                    <div className="flex gap-2">
                      <button
                        className="rounded-xl border border-[#aabfa3] bg-white px-4 py-2 font-semibold text-[#456250]"
                        onClick={() => {
                          setReplyingToId(undefined);
                          setReplyBody('');
                        }}
                        type="button"
                      >
                        Cancelar
                      </button>
                      <button
                        className="rounded-xl bg-[#3e7b52] px-4 py-2 font-semibold text-white disabled:opacity-50"
                        disabled={isSubmitting || currentUser.isPending}
                        type="submit"
                      >
                        {isSubmitting ? 'Publicando…' : 'Publicar respuesta'}
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
