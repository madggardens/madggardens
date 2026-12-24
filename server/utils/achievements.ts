import { z } from 'zod';
import {
  achievementCatalog,
  communityAchievementProfileSchema,
  type AchievementAction,
  type AchievementBadge,
  type Achievements,
} from '../../shared/contracts/achievements';
import { ApiError } from './api';
import { getServerSupabaseClient } from './supabase';

const catalogById = new Map(achievementCatalog.map((entry) => [entry.id, entry]));
const thresholds = achievementCatalog.map(({ id, metric, target }) => ({ id, metric, target }));
const syncResultSchema = z.object({
  metrics: z.record(z.string(), z.number().int().nonnegative()),
  awards: z.record(z.string(), z.boolean()),
  featured: z.string().nullable(),
});

function badgeFor(id: string | null): AchievementBadge | null {
  const entry = id && catalogById.get(id);
  return entry ? { id: entry.id, name: entry.name, level: entry.level } : null;
}

export async function getAchievements(userId: string): Promise<Achievements> {
  const { data, error } = await getServerSupabaseClient().rpc('sync_achievements', {
    p_user_id: userId,
    p_catalog: thresholds,
  });
  if (error) throw error;
  const { metrics, awards, featured } = syncResultSchema.parse(data);
  return {
    featured: badgeFor(featured),
    items: achievementCatalog.map(({ id, name, category, level, reason, target, metric }) => {
      const unlocked = Object.hasOwn(awards, id);
      return {
        id,
        name,
        category,
        level,
        reason,
        target,
        unlocked,
        progress: unlocked ? target : Math.min(target, metrics[metric] ?? 0),
        unread: awards[id] === true,
      };
    }),
  };
}

export async function applyAchievementAction(userId: string, input: AchievementAction) {
  const client = getServerSupabaseClient();
  switch (input.action) {
    case 'visit': {
      const { data, error } = await client.rpc('visit_garden_for_achievements', {
        p_user_id: userId,
        p_garden_id: input.gardenId,
      });
      if (error) throw error;
      return { changed: data };
    }
    case 'feature': {
      if (input.id && !catalogById.has(input.id)) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Ese logro no existe.');
      }
      const { data, error } = await client.rpc('feature_achievement', {
        p_user_id: userId,
        p_achievement_id: input.id,
      });
      if (error) throw error;
      if (!data) {
        throw new ApiError(409, 'VALIDATION_ERROR', 'Primero tienes que desbloquear ese logro.');
      }
      return { changed: true };
    }
    case 'read': {
      const { error } = await client.rpc('read_achievement_notices', {
        p_user_id: userId,
        p_ids: input.ids,
      });
      if (error) throw error;
      return { changed: true };
    }
  }
}

export async function getFeaturedAchievements(userIds: string[]) {
  const badges = new Map<string, AchievementBadge>();
  const uniqueIds = [...new Set(userIds)];
  if (uniqueIds.length === 0) return badges;

  const { data, error } = await getServerSupabaseClient().rpc('get_featured_achievements', {
    p_user_ids: uniqueIds,
  });
  if (error) throw error;
  for (const row of data) {
    const badge = badgeFor(row.achievement_id);
    if (badge) badges.set(row.user_id, badge);
  }
  return badges;
}

export async function getCommunityAchievementProfile(userId: string) {
  const { data, error } = await getServerSupabaseClient().rpc('get_community_achievement_profile', {
    p_user_id: userId,
  });
  if (error) throw error;
  if (!data) throw new ApiError(404, 'NOT_FOUND', 'No se ha encontrado el perfil.');
  const profile = z
    .object({
      nickname: z.string(),
      featured: z.string().nullable(),
      awards: z.array(z.string()),
    })
    .parse(data);
  const earned = new Set(profile.awards);
  return communityAchievementProfileSchema.parse({
    data: {
      nickname: profile.nickname,
      featured: badgeFor(profile.featured),
      items: achievementCatalog.filter((item) => earned.has(item.id)),
    },
  });
}
