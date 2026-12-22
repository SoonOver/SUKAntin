import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';

const reactHooksRecommended = reactHooks.configs.flat.recommended;

export default [
  {
    ignores: [
      'dist',
      'penjual/dist',
      'admin/dist',
      'node_modules',
      'penjual/node_modules',
      'src-tauri',
      'penjual/src-tauri',
      'supabase/functions',
    ],
  },
  js.configs.recommended,
  {
    files: ['src/**/*.{js,jsx}', 'penjual/src/**/*.{js,jsx}', 'admin/src/**/*.{js,jsx}', 'tests/**/*.{js,jsx}'],
    ...reactHooksRecommended,
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: { ...globals.browser },
    },
    plugins: {
      ...reactHooksRecommended.plugins,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooksRecommended.rules,
      'react-refresh/only-export-components': 'warn',
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['public/sw.js', 'penjual/public/sw.js'],
    languageOptions: { globals: { ...globals.serviceworker, ...globals.browser } },
  },
  {
    files: ['admin/server/**/*.js'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    files: ['tests/**/*.{js,jsx}', '*.config.js'],
    languageOptions: { globals: { ...globals.node } },
  },
];
