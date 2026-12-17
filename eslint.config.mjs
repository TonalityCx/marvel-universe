import { createConfigForNuxt } from '@nuxt/eslint-config/flat'

export default createConfigForNuxt({ features: { stylistic: false } }).prepend({
  ignores: ['.nuxt/**', '.output/**', 'playwright-report/**', 'test-results/**'],
})
