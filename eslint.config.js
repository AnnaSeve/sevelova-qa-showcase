// @ts-check
import js from '@eslint/js';
import playwright from 'eslint-plugin-playwright';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/', 'playwright-report/', 'test-results/', 'node_modules/', 'public/python-speedrun/pytest-wheels.js'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: { ...globals.browser } },
    rules: {
      eqeqeq: ['error', 'always'],
      'no-var': 'error',
      'prefer-const': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', ignoreRestSiblings: true }]
    }
  },
  {
    // Node code: the Worker, build scripts and test tooling.
    files: ['server/**', 'scripts/**', 'tests/**', 'branding/**', '*.config.{js,ts}'],
    languageOptions: { globals: { ...globals.node } }
  },
  {
    // Classic browser scripts loaded with <script>, not modules.
    files: ['public/python-speedrun/*.js'],
    languageOptions: { sourceType: 'script', globals: { ...globals.browser, CodeMirror: 'readonly', loadPyodide: 'readonly' } }
  },
  {
    files: ['public/python-speedrun/runner.js'],
    languageOptions: { globals: { ...globals.worker } }
  },
  {
    files: ['tests/**/*.ts'],
    ...playwright.configs['flat/recommended'],
    rules: {
      ...playwright.configs['flat/recommended'].rules,
      'playwright/no-wait-for-timeout': 'error',
      'playwright/no-force-option': 'error',
      'playwright/no-page-pause': 'error',
      'playwright/prefer-web-first-assertions': 'error',
      'playwright/prefer-to-have-count': 'error',
      'playwright/prefer-to-have-length': 'error',
      'playwright/no-useless-await': 'error',
      'playwright/no-useless-not': 'error',
      'playwright/missing-playwright-await': 'error',
      'playwright/no-raw-locators': ['error', { allowed: ['html', 'summary'] }],
      'playwright/expect-expect': ['error', { assertFunctionNames: ['expectNoA11yViolations', 'expectNoHorizontalOverflow'] }],
      '@typescript-eslint/no-non-null-assertion': 'warn'
    }
  }
);
