// @ts-check
// Enforces the parts of docs/CODING_STANDARDS.md that a linter can check.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';
import globals from 'globals';

export default tseslint.config(
  {
    ignores: ['**/dist/**', '**/node_modules/**', '**/coverage/**'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,

  // All code
  {
    languageOptions: {
      globals: { ...globals.node, ...globals.browser },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      // `function foo() {}` instead of `const foo = () => {}`.
      // Inline callbacks (onClick={() => ...}, list.map((x) => ...)) are still allowed.
      'func-style': ['error', 'declaration'],
      'no-console': ['error', { allow: ['warn', 'error'] }],
      eqeqeq: ['error', 'always'],
      'prefer-const': 'error',
    },
  },

  // Frontend: `interface` for object shapes
  {
    files: [
      'apps/booking/**/*.{ts,tsx}',
      'apps/dashboard/**/*.{ts,tsx}',
      'packages/shared/src/react/**/*.{ts,tsx}',
      'packages/shared/test/react/**/*.{ts,tsx}',
    ],
    rules: {
      '@typescript-eslint/consistent-type-definitions': ['error', 'interface'],
    },
  },

  // Backend and shared contracts: `type` for data structures
  {
    files: ['apps/api/**/*.ts', 'packages/shared/**/*.ts'],
    ignores: ['packages/shared/src/react/**', 'packages/shared/test/react/**'],
    rules: {
      '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
    },
  },

  // Dashboard: styles live in styled-components (<Component>.styles.ts), colours in colors.ts
  {
    files: ['apps/dashboard/src/**/*.{ts,tsx}'],
    ignores: ['apps/dashboard/src/colors.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'JSXAttribute[name.name=/^(style|styles)$/]',
          message: 'No inline styles: use styled-components in <Component>.styles.ts.',
        },
        {
          selector: 'Literal[value=/#[0-9a-fA-F]{3,8}\\b|rgba?\\(/]',
          message: 'No colour codes here: use a colour from colors.ts (e.g. color.white).',
        },
        {
          selector: 'TemplateElement[value.raw=/#[0-9a-fA-F]{3,8}\\b|rgba?\\(/]',
          message: 'No colour codes here: use a colour from colors.ts (e.g. color.white).',
        },
      ],
    },
  },

  // CLI scripts print to the terminal on purpose
  {
    files: [
      'apps/api/src/db/migrate.ts',
      'apps/api/src/db/make-migration.ts',
      'apps/api/src/db/seed.ts',
      'apps/api/src/cli/**/*.ts',
    ],
    rules: {
      'no-console': 'off',
    },
  },

  prettier,
);
