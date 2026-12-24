import { z } from 'zod';

export const achievementLevels = ['Bronce', 'Plata', 'Oro', 'Platino'] as const;
export const achievementLevelSchema = z.enum([...achievementLevels, 'Especial']);

const families = [
  [
    'gardens',
    'Creación',
    'Crea {n} jardines',
    [1, 2, 5, 10],
    ['Jardinero principiante', 'Jardinero ilusionado', 'Cultivador urbano', 'Maestro jardinero'],
  ],
  [
    'photos',
    'Fotografía',
    'Sube {n} fotos',
    [5, 10, 25, 50],
    [
      'Fotógrafo de barrio',
      'Fotógrafo ilusionado',
      'Cronista del jardín',
      'Cronista de los jardines',
    ],
  ],
  [
    'edits',
    'Edición',
    'Edita {n} jardines distintos',
    [3, 5, 10, 20],
    [
      'Ayudante del huerto',
      'Ayudante del jardín',
      'Cuidador de jardines',
      'Guardián de los jardines',
    ],
  ],
  [
    'visits',
    'Exploración',
    'Consulta {n} jardines publicados distintos',
    [5, 10, 25, 50],
    ['De paseo por el barrio', 'Explorador verde', 'Ruta de los jardines', 'Trotajardines'],
  ],
  [
    'comments',
    'Comunidad',
    'Publica {n} comentarios',
    [1, 5, 20, 50],
    ['Romper el hielo', 'Buen vecino', 'Consejero del huerto', 'Voz del barrio'],
  ],
  [
    'days',
    'Constancia',
    'Aporta en {n} días distintos',
    [3, 7, 15, 30],
    ['De vuelta al jardín', 'Rutina verde', 'Jardinero constante', 'Raíces en el barrio'],
  ],
  [
    'complete',
    'Fichas completas',
    'Completa {n} fichas con descripción, foto y especie',
    [1, 3, 5, 10],
    ['Jardín bien documentado', 'Fichas al día', 'Guía de jardines', 'Archivo verde'],
  ],
  [
    'species',
    'Especies',
    'Registra {n} especies distintas',
    [1, 5, 15, 30],
    ['Primera planta', 'Pequeño botánico', 'Botánico de barrio', 'Naturalista urbano'],
  ],
] as const;

const specials = [
  ['first-photo', 'photos', 1, 'Primera instantánea', 'Sube tu primera foto'],
  [
    'first-edit',
    'edits',
    1,
    'Primera ayuda',
    'Edita tu primer jardín o consigue que se apruebe una sugerencia tuya',
  ],
  ['first-visit', 'visits', 1, 'Primer paseo', 'Consulta tu primer jardín publicado'],
  [
    'first-suggestion',
    'suggestions',
    1,
    'Mano vecina',
    'Envía tu primera sugerencia para un jardín',
  ],
  [
    'approved-suggestion',
    'approved',
    1,
    'Buena idea',
    'Consigue que se apruebe tu primera sugerencia',
  ],
  ['photo-gardens', 'photoGardens', 5, 'Objetivo verde', 'Añade fotos a 5 jardines distintos'],
  [
    'photo-history',
    'photoHistory',
    1,
    'Antes y después',
    'Aporta fotos tomadas en dos fechas distintas en un mismo jardín',
  ],
  [
    'seasons',
    'seasons',
    4,
    'Todo el año en flor',
    'Aporta en las cuatro estaciones de un mismo año',
  ],
  [
    'rescue',
    'rescues',
    1,
    'Rescate verde',
    'Edita un jardín que lleva al menos seis meses sin cambios',
  ],
] as const;

const singularReasons: Record<string, string> = {
  gardens: 'Crea tu primer jardín',
  comments: 'Publica tu primer comentario',
  complete: 'Completa una ficha con descripción, foto y especie',
  species: 'Registra tu primera especie',
};

export const achievementCatalog = [
  ...families.flatMap(([metric, category, reason, thresholds, names]) =>
    thresholds.map((target, index) => ({
      id: `${metric}-${target}`,
      metric,
      category,
      level: achievementLevels[index],
      name: names[index],
      reason: (target === 1 && singularReasons[metric]) || reason.replace('{n}', String(target)),
      target,
    })),
  ),
  ...specials.map(([id, metric, target, name, reason]) => ({
    id,
    metric,
    category: 'Especiales',
    level: 'Especial' as const,
    name,
    reason,
    target,
  })),
];

export const achievementBadgeSchema = z.object({
  id: z.string(),
  name: z.string(),
  level: achievementLevelSchema,
});

export const communityAchievementProfileSchema = z.object({
  data: z.object({
    nickname: z.string(),
    featured: achievementBadgeSchema.nullable(),
    items: z.array(achievementBadgeSchema.extend({ reason: z.string() })),
  }),
});

export const achievementsResponseSchema = z.object({
  data: z.object({
    featured: achievementBadgeSchema.nullable(),
    items: z.array(
      achievementBadgeSchema.extend({
        category: z.string(),
        reason: z.string(),
        target: z.number(),
        progress: z.number(),
        unlocked: z.boolean(),
        unread: z.boolean(),
      }),
    ),
  }),
});

export const achievementActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('visit'), gardenId: z.uuid() }),
  z.object({ action: z.literal('feature'), id: z.string().max(80).nullable() }),
  z.object({ action: z.literal('read'), ids: z.array(z.string().max(80)).max(100) }),
]);

export type AchievementBadge = z.infer<typeof achievementBadgeSchema>;
export type AchievementAction = z.infer<typeof achievementActionSchema>;
export type Achievements = z.infer<typeof achievementsResponseSchema>['data'];
