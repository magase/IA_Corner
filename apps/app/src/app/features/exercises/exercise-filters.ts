import {
  Difficulties,
  Equipment,
  ExerciseCategories,
  type Difficulty,
  type EquipmentType,
  type ExerciseCategory,
  type Page,
  type SportDto,
} from '@corner/shared';
import type { ExerciseQuery } from '../../core/api/corner-api';

export const EXERCISES_PAGE_SIZE = 20;

/** Estado de los filtros de la lista de ejercicios. */
export interface ExerciseFilters {
  q: string;
  category: ExerciseCategory | null;
  difficulty: Difficulty | null;
  sport: string | null;
  onlyMyEquipment: boolean;
}

export const EMPTY_FILTERS: ExerciseFilters = {
  q: '',
  category: null,
  difficulty: null,
  sport: null,
  onlyMyEquipment: false,
};

export function isCategory(v: unknown): v is ExerciseCategory {
  return typeof v === 'string' && (ExerciseCategories as readonly string[]).includes(v);
}

export function isDifficulty(v: unknown): v is Difficulty {
  return typeof v === 'string' && (Difficulties as readonly string[]).includes(v);
}

/**
 * Material del perfil (string[] libre) a valores válidos del enum.
 * Sin material declarado se interpreta como "solo peso corporal" (NONE): la API ignora una lista vacía.
 */
export function profileEquipment(raw: readonly string[] | null | undefined): EquipmentType[] {
  const valid = (raw ?? []).filter((e): e is EquipmentType =>
    (Equipment as readonly string[]).includes(e),
  );
  const unique = [...new Set(valid)];
  return unique.length ? unique : ['NONE'];
}

/** Filtros de la UI a la consulta de la API. */
export function toExerciseQuery(
  f: ExerciseFilters,
  equipment: EquipmentType[] | null,
  page: number,
): ExerciseQuery {
  const q = f.q.trim();
  return {
    q: q.length ? q.slice(0, 200) : null,
    category: f.category,
    difficulty: f.difficulty,
    sport: f.sport,
    equipment: f.onlyMyEquipment && equipment?.length ? equipment : null,
    page,
    pageSize: EXERCISES_PAGE_SIZE,
  };
}

/** ¿Quedan páginas por cargar? */
export function hasMorePages(page: Page<unknown>, loaded: number): boolean {
  return page.items.length > 0 && loaded < page.total;
}

/** Solo deportes de striking (grappling no aparece en la app). */
export function strikingSports(sports: readonly SportDto[]): SportDto[] {
  return sports.filter((s) => s.category === 'STRIKING');
}

export function activeFilterCount(f: ExerciseFilters): number {
  return [f.category, f.difficulty, f.sport].filter(Boolean).length + (f.onlyMyEquipment ? 1 : 0);
}
