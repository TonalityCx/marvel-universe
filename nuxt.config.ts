import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },
  nitro: { prerender: {
    // Nitro supports this option although Nuxt's config types omit it.
    // @ts-expect-error Nitro prerender concurrency is supported at runtime.
    concurrency: 1,
    ignore: [route => route.includes('?')],
  } },
  modules: ['@pinia/nuxt'],
  css: ['~/assets/css/main.css'],
  vite: { plugins: [tailwindcss()] },
  runtimeConfig: { public: { supabaseUrl: '', supabaseKey: '', pagesAuth: false } },
  app: { head: { htmlAttrs: { lang: 'zh-CN' }, meta: [{ name: 'theme-color', content: '#0d0d0d' }] } },
})
