<script setup lang="ts">
import { Check, Plus } from 'lucide-vue-next'
import { released, type Movie } from '../lib/catalog'

const props = defineProps<{ movie: Movie, eager?: boolean }>()
const archive = useArchive()
const watched = computed(() => archive.watched(props.movie.id))
</script>

<template>
  <article class="poster-card">
    <div class="poster-frame">
      <NuxtLink :to="'/movies/' + movie.slug" :aria-label="movie.title_zh + '详情'">
        <Artwork :src="movie.poster_url" :alt="movie.title_zh + '海报'" :eager="eager" />
      </NuxtLink>
      <button
v-if="released(movie)" type="button" class="quick-check" :class="{ 'is-watched': watched }" :disabled="!archive.ready"
        :aria-label="(watched ? '取消打卡：' : '打卡：') + movie.title_zh" :aria-pressed="watched" @click="archive.set('watch', movie.id, !watched)">
        <Check v-if="watched" :size="19" /><Plus v-else :size="19" />
      </button>
      <span v-else class="poster-status">待上映</span>
    </div>
    <NuxtLink class="poster-title" :to="'/movies/' + movie.slug">{{ movie.title_zh }}</NuxtLink>
    <div class="poster-meta"><span>{{ movie.release_date.slice(0,4) }} <span class="meta-dot">·</span> #{{ String(movie.release_order).padStart(2,'0') }}</span><span v-if="watched" class="watched-text">已看</span></div>
  </article>
</template>
