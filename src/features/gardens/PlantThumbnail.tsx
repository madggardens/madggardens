import type { GardenPlant } from '../../../shared/contracts/gardens';

type PlantThumbnailProps = {
  plant: GardenPlant;
  className?: string;
};

export function PlantThumbnail({ plant, className = 'h-16 w-16' }: PlantThumbnailProps) {
  const name = plant.commonName ?? plant.scientificName;

  if (plant.photoUrl) {
    return (
      <img
        alt={`Miniatura de ${name} en iNaturalist`}
        className={`${className} shrink-0 rounded-xl bg-[#e2ecdc] object-cover`}
        loading="lazy"
        referrerPolicy="no-referrer"
        src={plant.photoUrl}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`${className} flex shrink-0 items-center justify-center rounded-xl bg-[#e2ecdc] text-2xl`}
    >
      🌿
    </span>
  );
}

export function PlantPhotoCredit({ plant }: { plant: GardenPlant }) {
  if (!plant.photoAttribution) return null;

  return (
    <p className="mt-1 text-xs leading-5 text-[#687d6d]">
      Foto:{' '}
      <a
        className="underline underline-offset-2"
        href={plant.sourceUrl}
        rel="noreferrer"
        target="_blank"
      >
        {plant.photoAttribution}
      </a>
    </p>
  );
}
