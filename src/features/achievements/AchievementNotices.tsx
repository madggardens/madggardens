import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Achievements } from '../../../shared/contracts/achievements';
import { achievementsChangedEvent, changeAchievements } from '../../api/client';
import { useAuth } from '../auth/useAuth';
import { achievementsQueryKey, useAchievements } from './useAchievements';

export function AchievementNotices({ paused }: { paused: boolean }) {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const achievements = useAchievements();

  useEffect(() => {
    function refresh() {
      void queryClient.invalidateQueries({ queryKey: achievementsQueryKey });
    }
    window.addEventListener(achievementsChangedEvent, refresh);
    return () => window.removeEventListener(achievementsChangedEvent, refresh);
  }, [queryClient]);

  const unread = achievements.data?.data.items.filter((item) => item.unread) ?? [];
  const next = unread[0];
  const nextId = next?.id;
  const markRead = useCallback(async () => {
    if (!session || !nextId) return;
    await changeAchievements({ action: 'read', ids: [nextId] }, session.access_token);
    const key = [...achievementsQueryKey, session.user.id];
    queryClient.setQueryData<{ data: Achievements }>(
      key,
      (current) =>
        current && {
          data: {
            ...current.data,
            items: current.data.items.map((item) =>
              item.id === nextId ? { ...item, unread: false } : item,
            ),
          },
        },
    );
    void queryClient.invalidateQueries({ queryKey: key });
  }, [nextId, queryClient, session]);

  if (paused || !session || !next) return null;

  return (
    <AchievementNotice
      key={`${session.user.id}-${next.id}`}
      item={next}
      more={unread.length - 1}
      onRead={markRead}
    />
  );
}

function AchievementNotice({
  item,
  more,
  onRead,
}: {
  item: { name: string; reason: string };
  more: number;
  onRead: () => Promise<void>;
}) {
  const [interacting, setInteracting] = useState(false);
  const [hidden, setHidden] = useState(false);
  const pending = useRef(false);

  const dismiss = useCallback(() => {
    if (pending.current) return;
    pending.current = true;
    void onRead().catch(() => setHidden(true));
  }, [onRead]);

  useEffect(() => {
    if (interacting || hidden) return;
    const timer = window.setTimeout(dismiss, 9000);
    return () => window.clearTimeout(timer);
  }, [dismiss, hidden, interacting]);

  if (hidden) return null;
  return (
    <aside
      aria-label="Aviso de logro"
      className="fixed inset-x-3 bottom-4 z-[1100] rounded-2xl border border-[#a4c898] bg-[#f2faec] p-4 text-[#214b33] shadow-lg sm:inset-x-auto sm:left-4 sm:w-96"
      onBlur={(event) => {
        if (
          !event.currentTarget.contains(event.relatedTarget) &&
          !event.currentTarget.matches(':hover')
        )
          setInteracting(false);
      }}
      onFocus={() => setInteracting(true)}
      onMouseEnter={() => setInteracting(true)}
      onMouseLeave={(event) => {
        if (!event.currentTarget.contains(document.activeElement)) setInteracting(false);
      }}
    >
      <button
        aria-label="Cerrar aviso de logro"
        className="absolute right-2 top-2 grid size-8 place-items-center rounded-full text-xl hover:bg-green-100"
        onClick={dismiss}
        type="button"
      >
        ×
      </button>
      <div role="status" aria-atomic="true" className="pr-8">
        <p className="text-sm font-semibold">Logro desbloqueado</p>
        <p className="text-lg font-bold">{item.name}</p>
        <p className="text-sm">{item.reason}.</p>
        {more > 0 && (
          <p className="mt-1 text-xs">
            También tienes {more} {more === 1 ? 'logro nuevo' : 'logros nuevos'}.
          </p>
        )}
      </div>
      <Link
        className="mt-2 inline-block text-sm font-semibold underline underline-offset-2"
        onClick={dismiss}
        to="/cuenta#logros"
      >
        Ver mis logros
      </Link>
    </aside>
  );
}
