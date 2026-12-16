import type { GardenNeed } from '../../../shared/contracts/gardens';

export const gardenNeedOptions: {
  value: GardenNeed;
  label: string;
  description: string;
  icon: string;
}[] = [
  {
    value: 'summer_watering',
    label: 'Riego en verano',
    description: 'Necesita apoyo de riego durante los meses más secos.',
    icon: '💧',
  },
  {
    value: 'weed_removal',
    label: 'Limpieza de maleza',
    description: 'Conviene retirar hierbas competidoras o invasoras.',
    icon: '🌱',
  },
  {
    value: 'waste_cleanup',
    label: 'Retirada de residuos',
    description: 'Hay basura u otros residuos que deberían retirarse.',
    icon: '🧤',
  },
  {
    value: 'new_plants',
    label: 'Nuevas plantas',
    description: 'El jardín admite o necesita nuevas incorporaciones.',
    icon: '🌿',
  },
];
