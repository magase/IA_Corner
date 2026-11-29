import type { Difficulty, EquipmentType, ExerciseDetailDto } from '@corner/shared';
import {
  barbell,
  basketball,
  body,
  business,
  cube,
  fitness,
  infinite,
  pulse,
  reorderTwo,
} from 'ionicons/icons';

/** Iconos de ionicons usados para el material (se registran con addIcons). */
export const EQUIPMENT_ICON_SET = {
  barbell,
  basketball,
  body,
  business,
  cube,
  fitness,
  infinite,
  pulse,
  reorderTwo,
};

const EQUIPMENT_ICONS: Record<EquipmentType, keyof typeof EQUIPMENT_ICON_SET> = {
  NONE: 'body',
  DUMBBELLS: 'barbell',
  KETTLEBELL: 'barbell',
  BARBELL: 'barbell',
  RESISTANCE_BAND: 'infinite',
  PULL_UP_BAR: 'reorderTwo',
  HEAVY_BAG: 'fitness',
  JUMP_ROPE: 'pulse',
  BOX: 'cube',
  MEDICINE_BALL: 'basketball',
  FULL_GYM: 'business',
};

/** Nombre kebab-case del icono para `<ion-icon name>`. */
export function equipmentIcon(code: EquipmentType): string {
  return (EQUIPMENT_ICONS[code] ?? 'barbell').replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
}

/** Color de Ionic según dificultad. */
export function difficultyColor(d: Difficulty): 'tertiary' | 'secondary' | 'primary' {
  return d === 'BEGINNER' ? 'tertiary' : d === 'INTERMEDIATE' ? 'secondary' : 'primary';
}

/** Valor recomendado traducible: clave i18n + parámetros. */
export interface DefaultItem {
  key: string;
  params: Record<string, string | number>;
}

/** Valores recomendados presentes (omite los null). */
export function defaultItems(d: ExerciseDetailDto['defaults']): DefaultItem[] {
  const out: DefaultItem[] = [];
  if (d.sets != null)
    out.push({ key: 'exercises.detail.defaults.sets', params: { value: d.sets } });
  if (d.reps) out.push({ key: 'exercises.detail.defaults.reps', params: { value: d.reps } });
  if (d.seconds != null)
    out.push({ key: 'exercises.detail.defaults.seconds', params: formatDuration(d.seconds) });
  if (d.restSec != null)
    out.push({ key: 'exercises.detail.defaults.rest', params: formatDuration(d.restSec) });
  return out;
}

/** Duración legible: "45 s" o "2:30 min". */
export function formatDuration(totalSec: number): { value: string } {
  const s = Math.max(0, Math.round(totalSec));
  if (s < 60) return { value: `${s} s` };
  const m = Math.floor(s / 60);
  const r = s % 60;
  return { value: r ? `${m}:${String(r).padStart(2, '0')} min` : `${m} min` };
}
