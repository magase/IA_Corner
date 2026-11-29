import type { Routes } from '@angular/router';

/**
 * /tabs/workouts
 * - ''     historial (lista / calendario premium) con el uso del límite gratuito
 * - 'new'  nuevo registro; acepta `?sessionId=` para prerrellenar con una sesión del plan
 * - ':id'  detalle de un registro
 */
export const WORKOUTS_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./workout-list.page').then((m) => m.WorkoutListPage),
  },
  {
    path: 'new',
    loadComponent: () => import('./workout-new.page').then((m) => m.WorkoutNewPage),
  },
  {
    path: ':id',
    loadComponent: () => import('./workout-detail.page').then((m) => m.WorkoutDetailPage),
  },
];
