import { useState } from 'react';

import { MAX_GARDEN_PLANTS, type GardenPlant } from '../../../shared/contracts/gardens';
import { recognizePlant } from '../../api/client';

export function usePlantRecognition(initialPlants: GardenPlant[], accessToken?: string) {
  const [plants, setPlants] = useState(initialPlants);
  const [isRecognizing, setIsRecognizing] = useState(false);

  async function recognize(file: File, signal: AbortSignal) {
    if (!accessToken) throw new Error('Inicia sesión para reconocer una planta.');
    if (plants.length >= MAX_GARDEN_PLANTS) {
      throw new Error(`El jardín admite un máximo de ${MAX_GARDEN_PLANTS} plantas.`);
    }

    setIsRecognizing(true);
    try {
      const { data: plant } = await recognizePlant(file, accessToken, signal);
      signal.throwIfAborted();
      const name = plant.commonName ?? plant.scientificName;
      if (plants.some((current) => current.taxonId === plant.taxonId)) {
        return `${name} ya está en la lista de plantas.`;
      }
      setPlants((current) => [...current, plant]);
      return `${name} se ha añadido a la lista de plantas del jardín.`;
    } finally {
      setIsRecognizing(false);
    }
  }

  return { plants, setPlants, isRecognizing, recognize };
}
