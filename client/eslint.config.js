import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    rules: {
      // La base actual usa `any` en varios endpoints/DTOs (esquema backend dinamico).
      // Para no bloquear QA/produccion por lint, lo dejamos permitido por ahora.
      '@typescript-eslint/no-explicit-any': 'off',
      // El proyecto exporta hooks/utilidades junto a providers y no queremos bloquear Fast Refresh.
      'react-refresh/only-export-components': 'off',
      // Regla muy agresiva para este codigo (hay varios efectos intencionales).
      'react-hooks/set-state-in-effect': 'off',
    },
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
  },
])