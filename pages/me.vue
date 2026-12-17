<script setup lang="ts">
import { Cloud, Download, Upload } from 'lucide-vue-next'
import { movies, series, released, validKey } from '../lib/catalog'
import { createBackup, mergePreview, progress, validateBackup, type RecordEntry } from '../lib/records'

const archive = useArchive()
const tab = ref('watched')
const overall = computed(() => progress(movies.filter(released), archive.watched))
const television = computed(() => progress(series.flatMap(item => item.seasons.flatMap(season => season.episodes)), archive.episode))
const incoming = ref<RecordEntry[] | null>(null)
const feedback = ref('')
const error = ref('')
const savingPreferences = ref(false)
const preferenceStatus = ref('')
const preview = computed(() => incoming.value && mergePreview(archive.records, incoming.value))
const list = computed(() => movies.filter(movie => tab.value === 'watched' ? archive.watched(movie.id)
  : tab.value === 'favorites' ? archive.favorite(movie.id) : archive.rating(movie.id) > 0))
const shows = computed(() => series.filter(show => tab.value === 'favorites' ? archive.favorite(show.id)
  : tab.value === 'rated' ? archive.rating(show.id) > 0 : show.seasons.some(season => season.episodes.some(episode => archive.episode(episode.id)))))

watch(() => archive.scope, () => { incoming.value = null; feedback.value = ''; error.value = ''; preferenceStatus.value = '' })

async function updatePreference(key: 'spoiler' | 'dim', event: Event) {
  const field = event.target as HTMLInputElement
  const account = archive.scope
  savingPreferences.value = true
  preferenceStatus.value = ''
  const spoiler = archive.settings?.spoiler_mode ?? true
  const theme = archive.settings?.theme ?? 'dark'
  const saved = await archive.set('settings','preferences', {
    spoiler_mode: key === 'spoiler' ? field.checked : spoiler,
    theme: key === 'dim' ? (field.checked ? 'dim' : 'dark') : theme,
  })
  savingPreferences.value = false
  if (account !== archive.scope) return
  if (saved) preferenceStatus.value = '显示设置已保存。'
  else field.checked = key === 'spoiler' ? spoiler : theme === 'dim'
}

function exportFile() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(createBackup(archive.records), null, 2)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'mcu-archive-' + new Date().toISOString().slice(0,10) + '.json'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function pickFile(event: Event) {
  const field = event.target as HTMLInputElement
  const file = field.files?.[0]
  const account = archive.scope
  error.value = ''
  feedback.value = ''
  incoming.value = null
  field.value = ''
  if (!file) return
  try {
    if (file.size > 2_000_000) throw new Error('备份文件超过 2 MB。')
    const parsed = validateBackup(JSON.parse(await file.text()), validKey)
    if (account === archive.scope) incoming.value = parsed
  } catch (cause) {
    if (account === archive.scope) error.value = cause instanceof SyntaxError ? '备份不是有效的 JSON 文件。' : (cause as Error).message
  }
}

async function importFile() {
  if (!preview.value) return
  const account = archive.scope
  if (archive.user && !(await archive.sync())) {
    error.value = '联网并完成云端读取后即可导入。'
    return
  }
  if (account !== archive.scope || !preview.value) return
  const selected = preview.value.additions
  if (!selected.length || await archive.writeEntries(selected, true)) {
    feedback.value = '已合并 ' + selected.length + ' 条记录。'
    incoming.value = null
    error.value = ''
  }
}
useHead({ title: '我的宇宙' })
</script>

<template>
  <div class="shell interior">
    <div class="page-intro"><span class="eyebrow"><i /> MY UNIVERSE</span><h1>我的宇宙<span>.</span></h1><p>你的观影进度、收藏与评分。</p></div>
    <div class="personal-layout">
      <section class="journey-panel">
        <h2>观影进度</h2>
        <p>电影 {{ overall.watched }} / {{ overall.total }} 部 · {{ overall.percent }}%</p><ProgressBar :value="overall.percent" label="电影观影进度" />
        <p>剧集 {{ television.watched }} / {{ television.total }} 集 · {{ television.percent }}%</p><ProgressBar :value="television.percent" label="剧集观影进度" />
      </section>
      <section class="journey-panel">
        <h2>存储与同步</h2>
        <p v-if="archive.user">{{ archive.user.email }}</p><p v-else>访客记录保存在当前浏览器。</p>
        <p v-if="archive.user" role="status">
          {{ archive.offline ? '网络离线' : archive.syncing ? '正在同步' : archive.syncError || '云端同步已连接' }}<span v-if="archive.pending"> · {{ archive.pending }} 条待同步</span>
        </p>
        <p v-if="archive.notice" role="status">{{ archive.notice }}</p>
        <div class="actions-row">
          <NuxtLink class="btn btn-secondary" to="/login"><Cloud :size="17" /> {{ archive.user ? '管理账号' : '云端账号' }}</NuxtLink>
          <button v-if="archive.user" type="button" class="btn btn-secondary" :disabled="archive.syncing || archive.offline" @click="archive.sync()">立即同步</button>
        </div>
      </section>
    </div>
    <section v-if="archive.guestOffer.length" class="settings-panel" aria-labelledby="merge-guest-title">
      <h2 id="merge-guest-title">合并访客记录</h2><p>此浏览器保存了 {{ archive.guestOffer.length }} 条访客记录。合并将填补云端缺少的记录，保留已有云端状态。</p>
      <div class="actions-row"><button type="button" class="btn btn-primary" @click="archive.resolveGuest(true)">合并到账号</button><button type="button" class="btn btn-secondary" @click="archive.resolveGuest(false)">跳过</button></div>
    </section>
    <section aria-label="观影记录">
      <div class="segmented" role="group" aria-label="记录类别">
        <button type="button" :aria-pressed="tab==='watched'" @click="tab='watched'">已看</button>
        <button type="button" :aria-pressed="tab==='favorites'" @click="tab='favorites'">收藏</button>
        <button type="button" :aria-pressed="tab==='rated'" @click="tab='rated'">评分</button>
      </div>
      <p class="result-count">{{ list.length + shows.length }} 部作品</p>
      <div v-if="!list.length && !shows.length" class="empty-state"><h2>这里还没有记录</h2><NuxtLink class="text-link" to="/movies">浏览电影海报墙</NuxtLink></div>
      <div v-else class="poster-grid">
        <div v-for="movie in list" :key="movie.id"><MovieCard :movie="movie" /><p v-if="tab==='rated'" class="watched-text">{{ archive.rating(movie.id) }} / 5 星</p></div>
        <article v-for="show in shows" :key="show.id" class="poster-card">
          <NuxtLink class="poster-frame" :to="'/series/' + show.slug"><Artwork :src="show.poster_url" :alt="show.title_zh + '海报'" /></NuxtLink>
          <NuxtLink class="poster-title" :to="'/series/' + show.slug">{{ show.title_zh }}</NuxtLink>
          <p v-if="tab==='rated'" class="watched-text">{{ archive.rating(show.id) }} / 5 星</p>
        </article>
      </div>
    </section>
    <section class="settings-panel" aria-labelledby="settings-title">
      <h2 id="settings-title">显示设置</h2>
      <label><input :checked="archive.settings?.spoiler_mode !== false" :disabled="!archive.ready || savingPreferences" type="checkbox" @change="updatePreference('spoiler', $event)">隐藏未观看作品可能涉及的关联信息</label>
      <label><input :checked="archive.settings?.theme === 'dim'" :disabled="!archive.ready || savingPreferences" type="checkbox" @change="updatePreference('dim', $event)">使用柔和深色背景</label>
      <p v-if="preferenceStatus" role="status">{{ preferenceStatus }}</p>
    </section>
    <section class="settings-panel" aria-labelledby="backup-title">
      <h2 id="backup-title">备份与恢复</h2>
      <p>导入之前可预览新增条目。合并时保留现有记录。</p>
      <div class="actions-row">
        <button class="btn btn-secondary" type="button" :disabled="!archive.ready" @click="exportFile"><Download :size="18" /> 导出 JSON</button>
        <label class="btn btn-secondary file-button"><Upload :size="18" /> 选择备份文件<input type="file" aria-label="选择备份文件" accept=".json,application/json" :disabled="!archive.ready" @change="pickFile"></label>
      </div>
      <div v-if="preview" class="state-box">
        <p>新增 {{ preview.additions.length }} 条，保留 {{ preview.preserved }} 条现有记录。</p>
        <ul v-if="preview.additions.length" class="backup-preview">
          <li v-for="item in preview.additions.slice(0,5)" :key="item.kind + item.key">{{ movies.find(movie => movie.id === item.key)?.title_zh ?? series.find(show => show.id === item.key || item.key.startsWith(show.id + ':'))?.title_zh ?? '显示设置' }} · {{ {watch:'观影',episode:'分集',favorite:'收藏',rating:'评分',settings:'设置'}[item.kind] }}</li>
        </ul>
        <div class="actions-row"><button type="button" class="btn btn-primary" @click="importFile">确认合并</button><button type="button" class="btn btn-secondary" @click="incoming=null">取消</button></div>
      </div>
      <p v-if="error" role="alert" class="error-text">{{ error }}</p><p v-if="feedback" role="status">{{ feedback }}</p>
    </section>
  </div>
</template>
