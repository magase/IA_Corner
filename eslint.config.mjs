import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';
import angular from 'angular-eslint';

// Librerías de infraestructura prohibidas en el núcleo (domain/application).
const INFRA_LIBS = ['@prisma/client', 'zod', 'jose', '@node-rs/*', 'node:*'];

const layer = (from, forbidden) => ({
  files: [`apps/api/src/**/${from}/**/*.ts`],
  ignores: ['**/*.test.ts'],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          ...forbidden.map((f) => ({
            group: [`**/${f}/**`, `**/${f}`],
            message: `Arquitectura hexagonal: la capa "${from}" no puede importar de "${f}".`,
          })),
          {
            group: INFRA_LIBS,
            message: `Arquitectura hexagonal: la capa "${from}" no puede usar librerías de infraestructura; define un puerto.`,
          },
        ],
      },
    ],
  },
});

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/coverage/**',
      '**/node_modules/**',
      'apps/app/.angular/**',
      'apps/app/android/**',
      'apps/app/ios/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true },
      ],
      'no-console': 'error',
    },
  },
  {
    files: ['**/*.test.ts', '**/test/**/*.ts'],
    rules: { '@typescript-eslint/no-non-null-assertion': 'off' },
  },
  // App Angular: componentes, plantillas inline y accesibilidad.
  {
    files: ['apps/app/src/**/*.ts'],
    extends: [...angular.configs.tsRecommended],
    processor: angular.processInlineTemplates,
    rules: {
      '@angular-eslint/component-selector': [
        'error',
        { type: 'element', prefix: 'corner', style: 'kebab-case' },
      ],
      '@angular-eslint/directive-selector': [
        'error',
        { type: 'attribute', prefix: 'corner', style: 'camelCase' },
      ],
      'no-console': ['error', { allow: ['error'] }],
      // Patrones idiomáticos de Angular: clases de componente sin lógica y output<void>().
      '@typescript-eslint/no-extraneous-class': 'off',
      '@typescript-eslint/no-invalid-void-type': 'off',
    },
  },
  {
    files: ['apps/app/src/**/*.html'],
    extends: [...angular.configs.templateRecommended, ...angular.configs.templateAccessibility],
  },
  // Reglas de dependencia entre capas: domain <- application <- infrastructure/interfaces
  layer('domain', ['application', 'infrastructure', 'interfaces']),
  layer('application', ['infrastructure', 'interfaces']),
  prettier,
);
