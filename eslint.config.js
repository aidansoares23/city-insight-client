import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      // __BUILD_ID__ is replaced at build time (vite.config.js `define`).
      globals: { ...globals.browser, __BUILD_ID__: 'readonly' },
      parserOptions: {
        ecmaVersion: 'latest',
        ecmaFeatures: { jsx: true },
        sourceType: 'module',
      },
    },
    rules: {
      'no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z_]', argsIgnorePattern: '^[A-Z_]' }],
      // shadcn/ui files intentionally co-export variant helpers alongside components
      'react-refresh/only-export-components': ['warn', { allowExportNames: ['useAuth', 'useLivabilityWeights', 'usePersonal', 'badgeVariants', 'buttonVariants'] }],
    },
  },
  {
    // Vercel Routing Middleware (edge runtime) and the Vite config (Node) can read process.env.
    files: ['middleware.js', 'vite.config.js'],
    languageOptions: { globals: { ...globals.browser, process: 'readonly' } },
  },
])
