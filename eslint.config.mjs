import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig([
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/.next/**',
      '**/.expo/**',
      '**/.turbo/**',
      '**/coverage/**',
      'apps/mobile/android/**',
      'apps/mobile/ios/**',
      'apps/desktop/release/**',
      'packages/api-client/src/schema.ts',
      // Skills installed as-is from their source (impeccable ships its own scripts).
      '.claude/skills/**',
      // Arc (uiarc.dev) components, installed as-is by the shadcn CLI.
      'apps/dashboard/src/components/arc/**',
      'apps/admin/src/components/arc/**',
      // Impeccable's decision sketches and notes for the admin console.
      'apps/admin/.impeccable/**',
    ],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    languageOptions: {
      globals: { ...globals.node },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  prettier,
]);
