<script setup lang="ts">
import { Cloud, LogOut } from 'lucide-vue-next'

const archive = useArchive()
const nuxt = useNuxtApp()
const config = useRuntimeConfig()
const mode = ref<'signin'|'signup'|'reset'>('signin')
const email = ref('')
const password = ref('')
const busy = ref(false)
const error = ref('')
const message = ref('')
const route = useRoute()
const changePassword = computed(() => archive.user && (archive.recovery || route.query.recover === '1'))

function select(next: typeof mode.value) {
  mode.value = next
  password.value = ''
  error.value = ''
  message.value = ''
}

async function submit() {
  const api = nuxt.$supabase
  if (!api || busy.value) return
  busy.value = true
  message.value = ''
  error.value = ''
  const callback = new URL(config.app.baseURL + 'login', window.location.origin)
  try {
    if (config.public.pagesAuth) {
      const result = await api.auth.signInWithOtp({ email: email.value.trim(), options: { emailRedirectTo: callback.href } })
      if (result.error) throw result.error
      message.value = '请在当前浏览器打开邮件中的登录链接。'
    } else if (changePassword.value) {
      const result = await api.auth.updateUser({ password: password.value })
      if (result.error) throw result.error
      archive.recovery = false
      await navigateTo('/me')
    } else if (mode.value === 'reset') {
      callback.searchParams.set('recover', '1')
      const result = await api.auth.resetPasswordForEmail(email.value.trim(), { redirectTo: callback.href })
      if (result.error) throw result.error
      message.value = '如果邮箱已注册，请在当前浏览器打开邮件中的恢复链接。'
    } else if (mode.value === 'signup') {
      const result = await api.auth.signUp({ email: email.value.trim(), password: password.value, options: { emailRedirectTo: callback.href } })
      if (result.error) throw result.error
      if (result.data.session) await navigateTo('/me')
      else message.value = '请在当前浏览器打开邮件中的链接，完成注册。'
    } else {
      const result = await api.auth.signInWithPassword({ email: email.value.trim(), password: password.value })
      if (result.error) throw result.error
      await navigateTo('/me')
    }
  } catch {
    error.value = config.public.pagesAuth ? '登录链接发送失败，请检查邮箱和邮件服务配置。' : changePassword.value ? '密码更新失败，请确认恢复链接仍有效，并使用至少 8 位的密码。'
      : mode.value === 'signin' ? '登录失败。请核对邮箱和密码，并确认邮箱已验证。'
        : '请求暂未完成，请确认邮箱、网络或邮件服务配置后重试。'
  } finally {
    busy.value = false
  }
}

async function signOut() {
  const result = await nuxt.$supabase?.auth.signOut({ scope: 'local' })
  if (result?.error) error.value = '退出失败，请稍后重试。'
  else { select('signin'); await navigateTo('/login') }
}
useHead({ title: '账号' })
</script>

<template>
  <div class="shell interior">
    <section class="auth-panel" aria-labelledby="auth-title">
      <Cloud :size="26" />
      <h2 id="auth-title">{{ changePassword ? '重设密码' : '云端账号' }}</h2>
      <p v-if="!archive.ready">正在读取账号状态…</p>
      <template v-else-if="!archive.configured">
        <p>当前为本地访客模式。配置 Supabase 后可注册、登录并在设备间同步。</p>
        <NuxtLink class="btn btn-primary" to="/me">进入我的宇宙</NuxtLink>
      </template>
      <template v-else-if="archive.user && !changePassword">
        <p>{{ archive.user.email }}</p>
        <NuxtLink class="btn btn-primary" to="/me">进入我的宇宙</NuxtLink>
        <button type="button" class="btn btn-secondary" @click="signOut"><LogOut :size="18" /> 退出登录</button>
      </template>
      <template v-else>
        <div v-if="!changePassword && !config.public.pagesAuth" class="segmented" role="group" aria-label="账号操作">
          <button type="button" :aria-pressed="mode==='signin'" @click="select('signin')">登录</button>
          <button type="button" :aria-pressed="mode==='signup'" @click="select('signup')">注册</button>
          <button type="button" :aria-pressed="mode==='reset'" @click="select('reset')">找回密码</button>
        </div>
        <form @submit.prevent="submit">
          <label v-if="!changePassword" class="form-field">邮箱<input v-model="email" type="email" autocomplete="email" required></label>
          <label v-if="!config.public.pagesAuth && (changePassword || mode !== 'reset')" class="form-field">{{ changePassword ? '新密码' : '密码' }}
            <input v-model="password" type="password" :autocomplete="changePassword || mode === 'signup' ? 'new-password' : 'current-password'" :minlength="changePassword || mode === 'signup' ? 8 : undefined" required>
          </label>
          <button type="submit" class="btn btn-primary" :disabled="busy">{{ busy ? '处理中…' : config.public.pagesAuth ? '发送登录链接' : changePassword ? '保存新密码' : mode === 'reset' ? '发送恢复邮件' : mode === 'signup' ? '创建账号' : '登录' }}</button>
        </form>
      </template>
      <p v-if="error" role="alert" class="error-text">{{ error }}</p>
      <p v-if="message" role="status">{{ message }}</p>
    </section>
  </div>
</template>
