<script setup lang="ts">
import { ArrowDown, ArrowRight, Film, Play } from 'lucide-vue-next'
import { movies, phases, released, roman } from '../lib/catalog'
import { progress } from '../lib/records'

const archive = useArchive()
const spotlight = movies.find(movie => movie.slug === 'avengers-endgame')!
const next = computed(() => movies.find(movie => released(movie) && !archive.watched(movie.id)))
const upcoming = movies.find(movie => !released(movie))
const overall = computed(() => progress(movies.filter(released), archive.watched))
const phaseProgress = computed(() => phases.map((label, index) => ({
  label, ...progress(movies.filter(movie => movie.phase === index+1 && released(movie)), archive.watched),
})))
const wall = movies.filter(movie => movie.phase === 1)
useSeoMeta({ description: '从钢铁侠到多元宇宙，按阶段探索 MCU 电影、剧集并记录个人观影进度。' })
</script>

<template>
  <div>
  <section class="hero" aria-labelledby="hero-title">
    <div class="hero-image"><Artwork :src="spotlight.backdrop_url" alt="" wide eager /></div>
    <div class="hero-shade" />
    <div class="shell hero-inner">
      <div class="hero-copy">
        <span class="eyebrow"><i /> 漫威电影宇宙 <span class="eyebrow-en">/ MCU ARCHIVE</span></span>
        <h1 id="hero-title">漫威宇宙<br>档案馆<span>.</span></h1>
        <p>从《钢铁侠》初登银幕，到多元宇宙展开。<br>探索每一部作品，记录你的观影旅程。</p>
        <div class="actions-row">
          <NuxtLink class="btn btn-primary" to="/movies"><Film :size="18" /> 探索电影 <ArrowRight :size="18" /></NuxtLink>
          <NuxtLink class="btn btn-ghost" to="/guide">观影指南</NuxtLink>
        </div>
      </div>
      <div class="hero-credit">
        <a href="#journey" class="hero-scroll" aria-label="查看观影进度"><ArrowDown :size="18" /></a>
        <NuxtLink :to="'/movies/' + spotlight.slug" class="hero-film"><span>{{ spotlight.title_zh }}</span><small>AVENGERS: ENDGAME · 2019</small></NuxtLink>
      </div>
    </div>
  </section>
  <div class="shell home-body">
    <section id="journey" aria-labelledby="journey-title">
      <div class="section-heading"><div><h2 id="journey-title">我的观影旅程</h2><p>按阶段追踪你的 MCU 电影进度。</p></div><NuxtLink class="text-link" to="/me">我的宇宙 <ArrowRight :size="17" /></NuxtLink></div>
      <div class="journey-grid">
        <article class="journey-panel">
          <div class="progress-summary">
            <div><span class="muted">电影观影进度</span><strong class="large-number">{{ overall.watched }}<small> / {{ overall.total }} 部</small></strong></div>
            <strong class="percent">{{ overall.percent }}%</strong>
          </div>
          <ProgressBar :value="overall.percent" label="电影总进度" />
        </article>
        <article class="journey-panel next-panel">
          <Artwork v-if="next" :src="next.poster_url" :alt="next.title_zh + '海报'" />
          <div><span class="eyebrow">{{ overall.watched ? '继续观看' : '开始观影' }}</span><h3>{{ next?.title_zh ?? '电影已全部打卡' }}</h3><p v-if="next">{{ next.title_en }} · {{ next.release_date.slice(0,4) }}</p></div>
          <NuxtLink v-if="next" class="next-arrow" :to="'/movies/' + next.slug" :aria-label="'查看' + next.title_zh"><Play :size="17" /></NuxtLink>
        </article>
      </div>
      <div class="phase-grid">
        <NuxtLink v-for="(item, index) in phaseProgress" :key="item.label" :to="{ path:'/movies', query:{ phase:index+1 } }" class="phase-tile">
          <span class="phase-roman">{{ roman[index] }}</span>
          <span class="phase-label">{{ item.label }}</span>
          <ProgressBar :value="item.percent" :label="item.label + '进度'" />
          <small>{{ item.watched }} / {{ item.total }} 部</small>
        </NuxtLink>
      </div>
    </section>
    <section class="home-wall" aria-labelledby="wall-title">
      <div class="section-heading"><div><h2 id="wall-title">从第一阶段开始</h2><p>按上映顺序重温 MCU 的开端。</p></div><NuxtLink class="text-link" to="/movies">全部电影 <ArrowRight :size="17" /></NuxtLink></div>
      <div class="poster-grid"><MovieCard v-for="movie in wall" :key="movie.id" :movie="movie" /></div>
    </section>
    <section v-if="upcoming" class="upcoming-panel" aria-labelledby="upcoming-title">
      <div><span class="eyebrow">即将上映 · {{ upcoming.release_date }}（美国）</span><h2 id="upcoming-title">{{ upcoming.title_zh }}</h2><p>{{ upcoming.title_en }}</p></div>
      <NuxtLink class="btn btn-secondary" :to="'/movies/' + upcoming.slug">查看新片 <ArrowRight :size="18" /></NuxtLink>
    </section>
  </div>
  </div>
</template>
