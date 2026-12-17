<script setup lang="ts">
import { ArrowLeft, ArrowUpRight, Check, Plus } from 'lucide-vue-next'
import { series } from '../../lib/catalog'
import { progress } from '../../lib/records'

const route = useRoute()
const archive = useArchive()
const current = series.find(item => item.slug === route.params.slug)
if (!current) throw createError({ statusCode: 404, statusMessage: '找不到这部剧集', fatal: true })
const show = current
const active = ref(1)
const selected = computed(() => show.seasons.find(season => season.number === active.value)!)
const completed = computed(() => progress(selected.value.episodes, archive.episode))
useHead({ title: show.title_zh })
</script>

<template>
  <div>
    <section class="detail-hero">
      <div v-if="show.backdrop_url" class="detail-backdrop"><Artwork :src="show.backdrop_url" alt="" wide eager /></div>
      <div class="shell detail-inner">
        <NuxtLink class="text-link back-link" to="/series"><ArrowLeft :size="17" /> 剧集档案</NuxtLink>
        <div class="detail-grid">
          <Artwork :src="show.poster_url" :alt="show.title_zh + '海报'" eager />
          <div class="detail-copy">
            <span class="eyebrow"><i /> MCU SERIES</span>
            <h1>{{ show.title_zh }}</h1><p class="english-title">{{ show.title_en }}</p>
            <p class="detail-meta">{{ show.release_date }} · {{ show.seasons.length }} 季</p>
            <PersonalActions :id="show.id" can-rate />
            <div class="source-list">
              <a class="text-link" :href="show.source_url" target="_blank" rel="noopener">发行资料 <ArrowUpRight :size="15" /></a>
              <a v-if="show.image_source_url" class="text-link" :href="show.image_source_url" target="_blank" rel="noopener">剧集资料与图像来源 <ArrowUpRight :size="15" /></a>
            </div>
          </div>
        </div>
      </div>
    </section>
    <section class="shell related-section">
      <div class="section-heading"><div><h2>分集进度</h2><p>{{ completed.watched }} / {{ completed.total }} 集已看</p></div></div>
      <div class="segmented season-tabs" role="group" aria-label="选择季">
        <button v-for="season in show.seasons" :key="season.number" type="button" :aria-pressed="season.number === active" @click="active = season.number">第 {{ season.number }} 季</button>
      </div>
      <ProgressBar :value="completed.percent" :label="'第 ' + active + ' 季进度'" />
      <div class="episode-grid">
        <button v-for="episode in selected.episodes" :key="episode.id" class="episode" type="button" :disabled="!archive.ready" :aria-pressed="archive.episode(episode.id)" @click="archive.set('episode', episode.id, !archive.episode(episode.id))">
          <span>第 {{ episode.number }} 集</span><Check v-if="archive.episode(episode.id)" :size="20" /><Plus v-else :size="20" />
        </button>
      </div>
    </section>
  </div>
</template>
