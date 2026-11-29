import type { Routes } from '@angular/router';

export const NUTRITION_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./nutrition.page').then((m) => m.NutritionPage) },
];
