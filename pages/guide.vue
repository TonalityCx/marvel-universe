<script setup lang="ts">
import { ArrowUpRight, Check, Plus } from 'lucide-vue-next'
import { movies, released, phases, sources } from '../lib/catalog'

const archive = useArchive()
const mode = ref('release')
const modes = [{ key: 'release', label: '上映顺序' }, { key: 'timeline', label: '剧情时间线' }, { key: 'essential', label: '主线精简' }]
const rows = computed(() => {
  const list = movies.filter(released)
  if (mode.value === 'timeline') return list.filter(item => item.timeline_order != null).sort((a,b) => a.timeline_order! - b.timeline_order!)
  if (mode.value === 'essential') return list.filter(item => item.essential)
  return list
})
useHead({ title: '观影指南' })
</script>

<template>
  <div class="shell interior guide-page">
    <div class="page-intro"><span class="eyebrow"><i /> WATCH GUIDE</span><h1>观影指南<span>.</span></h1><p>选择一条路线，按你的节奏探索漫威电影宇宙。</p></div>
    <div class="segmented" role="group" aria-label="观影路线">
      <button v-for="option in modes" :key="option.key" :aria-pressed="mode === option.key" type="button" @click="mode = option.key">{{ option.label }}</button>
    </div>
    <p v-if="mode === 'timeline'" class="guide-note">按作品主线的相对位置排列。平行宇宙与跨时期故事的排序存在不同解读。《蜘蛛侠：崭新之日》为编辑排序。<a :href="sources.timeline" target="_blank" rel="noopener">排序口径 <ArrowUpRight :size="15" /></a></p>
    <p v-else-if="mode === 'essential'" class="guide-note">编辑推荐的精简路线，覆盖复仇者集结、无限传奇与多元宇宙。</p>
    <p v-else class="guide-note">按美国首轮公映时间排列。<a :href="sources.release" target="_blank" rel="noopener">发行顺序参考 <ArrowUpRight :size="15" /></a></p>
    <ol class="guide-list">
      <li v-for="(movie, index) in rows" :key="movie.id">
        <span class="guide-order">{{ String(index+1).padStart(2,'0') }}</span>
        <NuxtLink :to="'/movies/' + movie.slug">
          <Artwork :src="movie.poster_url" :alt="movie.title_zh + '海报'" />
          <span><strong>{{ movie.title_zh }}</strong><small>{{ movie.release_date.slice(0,4) }} · {{ phases[movie.phase-1] }}</small></span>
        </NuxtLink>
        <button
type="button" class="btn btn-secondary guide-check" :aria-label="(archive.watched(movie.id) ? '取消打卡：' : '打卡：') + movie.title_zh"
          :aria-pressed="archive.watched(movie.id)" :disabled="!archive.ready" @click="archive.set('watch', movie.id, !archive.watched(movie.id))">
          <Check v-if="archive.watched(movie.id)" :size="18" /><Plus v-else :size="18" />
        </button>
      </li>
    </ol>
  </div>
</template>
