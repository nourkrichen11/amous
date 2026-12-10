import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTypescript from 'eslint-config-next/typescript'

const config = [
  ...nextVitals,
  ...nextTypescript,
  {
    // A leading underscore marks a parameter/variable kept on purpose but unused
    // (e.g. `_locale` on functions whose callers still pass a locale).
    rules: {
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }]
    }
  },
  {
    ignores: ['.next/**', 'node_modules/**', 'media/**']
  }
]

export default config
