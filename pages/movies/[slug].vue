<script setup lang="ts">
import { ArrowLeft, ArrowUpRight } from 'lucide-vue-next'
import { movies, phases, released } from '../../lib/catalog'
import platforms from '../../data/platforms.json'

const route = useRoute()
const archive = useArchive()
const current = movies.find(item => item.slug === route.params.slug)
if (!current) throw createError({ statusCode: 404, statusMessage: '找不到这部电影', fatal: true })
const movie = current
const availability = (platforms as Record<string, { name: string, region: string, url: string, verifiedAt: string }[]>)[movie.slug] ?? []
const related = computed(() => movies.filter(item => item.saga === movie.saga && item.id !== movie.id &&
  (archive.settings?.spoiler_mode === false || archive.watched(movie.id) || item.release_order < movie.release_order)))
useHead({ title: movie.title_zh })
</script>

<template>
  <div>
    <section class="detail-hero">
      <div v-if="movie.backdrop_url" class="detail-backdrop"><Artwork :src="movie.backdrop_url" alt="" wide eager /></div>
      <div class="shell detail-inner">
        <NuxtLink class="text-link back-link" to="/movies"><ArrowLeft :size="17" /> 电影海报墙</NuxtLink>
        <div class="detail-grid">
          <Artwork :src="movie.poster_url" :alt="movie.title_zh + '海报'" eager />
          <div class="detail-copy">
            <span class="eyebrow"><i /> {{ phases[movie.phase-1] }} · 电影 {{ String(movie.release_order).padStart(2,'0') }}</span>
            <h1>{{ movie.title_zh }}</h1><p class="english-title">{{ movie.title_en }}</p>
            <p class="detail-meta">{{ movie.release_date }} · 美国{{ released(movie) ? '公映' : '计划公映' }} <span v-if="!released(movie)" class="badge">待上映</span></p>
            <PersonalActions :id="movie.id" :can-watch="released(movie)" :can-rate="released(movie)" />
            <div v-if="availability.length" class="source-list">
              <a v-for="platform in availability" :key="platform.url" class="text-link" :href="platform.url" target="_blank" rel="noopener">{{ platform.name }} · {{ platform.region }} · {{ platform.verifiedAt }} 核验 <ArrowUpRight :size="15" /></a>
            </div>
            <div class="source-list">
              <a class="text-link" :href="movie.source_url" target="_blank" rel="noopener">发行资料 <ArrowUpRight :size="15" /></a>
              <a v-if="movie.image_source_url" class="text-link" :href="movie.image_source_url" target="_blank" rel="noopener">图像来源 <ArrowUpRight :size="15" /></a>
            </div>
          </div>
        </div>
      </div>
    </section>
    <section v-if="related.length" class="shell related-section">
      <div class="section-heading"><div><h2>关联电影</h2><p>同系列作品</p></div></div>
      <div class="poster-grid"><MovieCard v-for="item in related" :key="item.id" :movie="item" /></div>
    </section>
  </div>
</template>
