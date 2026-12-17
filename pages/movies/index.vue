<script setup lang="ts">
import { ArrowRight, Film, Search } from 'lucide-vue-next'
import { movieFilter, movies, phases, released, roman } from '../../lib/catalog'

const archive = useArchive()
const route = useRoute()
const query = ref('')
const phase = computed(() => Math.max(0, Math.min(6, Number(route.query.phase) || 0)))
const status = ref('all')
const direction = ref('oldest')
const states = [{ id: 'all', label: '全部' }, { id: 'watched', label: '已看' }, { id: 'unwatched', label: '未看' }, { id: 'upcoming', label: '待上映' }]
const results = computed(() => movieFilter(movies, query.value, status.value, archive.watched, phase.value))
const groups = computed(() => {
  const order = phases.map((label, index) => ({ label, number: index + 1, items: results.value.filter(item => item.phase === index + 1 && released(item)) }))
  if (direction.value === 'newest') { order.reverse(); order.forEach(group => group.items.reverse()) }
  return order.filter(group => group.items.length)
})
const upcoming = computed(() => results.value.filter(item => !released(item)))
useHead({ title: '电影海报墙' })
</script>

<template>
  <div class="shell interior">
    <div class="page-intro">
      <span class="eyebrow"><i /> MCU FILMS</span>
      <h1>电影海报墙<span>.</span></h1>
      <p>从无限传奇到多元宇宙传奇，按阶段探索 MCU 电影。</p>
    </div>
    <div class="catalog-controls">
      <div class="control-line">
        <label class="search-field"><Search :size="19" /><input v-model="query" type="search" placeholder="搜索片名、英文名或年份" aria-label="搜索电影"></label>
        <label class="sort-field"><span class="muted">排序</span><select v-model="direction" aria-label="电影排序"><option value="oldest">上映从早到晚</option><option value="newest">上映从晚到早</option></select></label>
      </div>
      <div class="control-line filter-line">
        <div class="segmented" role="group" aria-label="观影状态">
          <button v-for="item in states" :key="item.id" type="button" :aria-pressed="status === item.id" @click="status = item.id">{{ item.label }}</button>
        </div>
        <label class="sort-field"><span class="muted">阶段</span><select :value="phase" aria-label="电影阶段" @change="navigateTo({path:'/movies',query: Number(($event.target as HTMLSelectElement).value) ? {phase: ($event.target as HTMLSelectElement).value} : {}})">
          <option :value="0">全部阶段</option><option v-for="(item, index) in phases" :key="item" :value="index+1">{{ item }}</option>
        </select></label>
      </div>
    </div>
    <p class="result-count" aria-live="polite">{{ results.length }} 部作品</p>
    <div v-if="!results.length" class="empty-state"><Film :size="34" /><h2>没有符合条件的电影</h2><p>试试其他片名、阶段或观影状态。</p>
      <button type="button" class="btn btn-secondary" @click="query=''; status='all'; navigateTo('/movies')">清除筛选</button></div>
    <section v-for="(group, index) in groups" :key="group.number" class="catalog-section" :aria-label="group.label">
      <div class="group-heading"><span class="phase-roman">{{ roman[group.number-1] }}</span><h2>{{ group.label }}</h2><span class="muted">{{ group.items.length }} 部</span></div>
      <div class="poster-grid"><MovieCard v-for="(movie, position) in group.items" :key="movie.id" :movie="movie" :eager="index === 0 && position < 4" /></div>
    </section>
    <section v-if="upcoming.length" class="catalog-section" aria-label="待上映影片">
      <div class="group-heading"><h2>即将上映</h2><span class="muted">{{ upcoming.length }} 部</span></div>
      <div class="poster-grid"><MovieCard v-for="movie in upcoming" :key="movie.id" :movie="movie" /></div>
    </section>
    <NuxtLink to="/guide" class="text-link bottom-link">查看观影顺序 <ArrowRight :size="17" /></NuxtLink>
  </div>
</template>
