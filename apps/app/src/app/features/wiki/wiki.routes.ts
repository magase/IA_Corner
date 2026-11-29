import type { Routes } from '@angular/router';

/** Wiki: lista por categorías y artículo por slug (/tabs/wiki/:slug, enlazado desde nutrición). */
export const WIKI_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./wiki-list.page').then((m) => m.WikiListPage),
  },
  {
    path: ':slug',
    loadComponent: () => import('./wiki-article.page').then((m) => m.WikiArticlePage),
  },
];
