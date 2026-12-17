<script setup lang="ts">
import { Search } from 'lucide-vue-next'
import { series } from '../../lib/catalog'
import { progress } from '../../lib/records'

const archive = useArchive()
const query = ref('')
const results = computed(() => series.filter(item => (item.title_zh + ' ' + item.title_en).toLowerCase().includes(query.value.trim().toLowerCase())))
const seasonProgress = (item: typeof series[number]) => progress(item.seasons.flatMap(season => season.episodes), archive.episode)
useHead({ title: '剧集档案' })
</script>

<template>
  <div class="shell interior">
    <div class="page-intro"><span class="eyebrow"><i /> MCU SERIES</span><h1>剧集档案<span>.</span></h1><p>探索漫威影业剧集，逐季逐集记录观影。</p></div>
    <label class="search-field compact-search"><Search :size="19" /><input v-model="query" type="search" placeholder="搜索剧集" aria-label="搜索剧集"></label>
    <p class="result-count" aria-live="polite">{{ results.length }} 部剧集</p>
    <div v-if="!results.length" class="empty-state"><h2>没有匹配的剧集</h2></div>
    <div class="poster-grid">
      <article v-for="item in results" :key="item.id" class="poster-card">
        <NuxtLink class="poster-frame" :to="'/series/' + item.slug"><Artwork :src="item.poster_url" :alt="item.title_zh + '海报'" /></NuxtLink>
        <NuxtLink class="poster-title" :to="'/series/' + item.slug">{{ item.title_zh }}</NuxtLink>
        <div class="poster-meta"><span>{{ item.release_date.slice(0,4) }} · {{ item.seasons.length }} 季</span><span>{{ seasonProgress(item).watched }}/{{ seasonProgress(item).total }} 集</span></div>
        <ProgressBar :value="seasonProgress(item).percent" :label="item.title_zh + '观影进度'" />
      </article>
    </div>
  </div>
</template>
