import type { GardenDetail } from '../../../shared/contracts/gardens';

type GardenSubpage = 'edit' | 'history' | 'suggest';

export function gardenPath(garden: Pick<GardenDetail, 'id' | 'slug'>, subpage?: GardenSubpage) {
  const path = `/gardens/${garden.slug ?? garden.id}`;
  return subpage ? `${path}/${subpage}` : path;
}
