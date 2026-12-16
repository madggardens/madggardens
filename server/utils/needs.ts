import { z } from 'zod';

import { gardenNeedSchema, type GardenNeed } from '../../shared/contracts/gardens';
import { ApiError } from './api';
import { getServerSupabaseClient } from './supabase';

const gardenNeedRowSchema = z.object({ need: gardenNeedSchema });

export async function replaceGardenNeeds(gardenId: string, needs: GardenNeed[]) {
  const { data, error } = await getServerSupabaseClient().rpc('replace_garden_needs', {
    p_garden_id: gardenId,
    p_needs: needs,
  });
  if (error) throw error;
  if (!data) throw new ApiError(404, 'NOT_FOUND', 'No se ha encontrado el jardín.');
}

export async function getGardenNeeds(gardenId: string): Promise<GardenNeed[]> {
  const { data, error } = await getServerSupabaseClient().rpc('get_garden_needs', {
    p_garden_id: gardenId,
  });
  if (error) throw error;
  return z
    .array(gardenNeedRowSchema)
    .parse(data)
    .map((row) => row.need);
}
