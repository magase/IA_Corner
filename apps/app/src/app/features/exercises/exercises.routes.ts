import type { Routes } from '@angular/router';

/** Biblioteca de ejercicios: lista con filtros y ficha por slug (/tabs/exercises/:slug). */
export const EXERCISES_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./exercise-list.page').then((m) => m.ExerciseListPage),
  },
  {
    path: ':slug',
    loadComponent: () => import('./exercise-detail.page').then((m) => m.ExerciseDetailPage),
  },
];
