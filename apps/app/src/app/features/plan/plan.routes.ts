import type { Routes } from '@angular/router';

export const PLAN_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./plan.page').then((m) => m.PlanPage) },
  {
    path: 'session/:id',
    loadComponent: () => import('./session.page').then((m) => m.SessionPage),
  },
];
