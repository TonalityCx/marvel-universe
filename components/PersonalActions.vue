<script setup lang="ts">
import { Bookmark, Check, Plus, Star } from 'lucide-vue-next'
const props = defineProps<{ id: string, canWatch?: boolean, canRate?: boolean }>()
const archive = useArchive()
const watched = computed(() => archive.watched(props.id))
const saved = computed(() => archive.favorite(props.id))
const rating = computed(() => archive.rating(props.id))
</script>

<template>
  <div class="detail-actions">
    <div class="actions-row">
      <button v-if="canWatch" :disabled="!archive.ready" class="btn btn-primary" type="button" :aria-pressed="watched" @click="archive.set('watch', id, !watched)">
        <Check v-if="watched" :size="18" /><Plus v-else :size="18" />{{ watched ? '已打卡 · 点击取消' : '标记已看' }}
      </button>
      <button :disabled="!archive.ready" class="btn btn-secondary" type="button" :aria-pressed="saved" @click="archive.set('favorite', id, !saved)">
        <Bookmark :size="18" :fill="saved ? 'currentColor' : 'none'" />{{ saved ? '已收藏' : '收藏作品' }}
      </button>
    </div>
    <div v-if="canRate" class="rating" role="group" aria-label="我的评分">
      <span>我的评分</span>
      <button
v-for="score in 5" :key="score" :disabled="!archive.ready" class="star" :class="{ filled: score <= rating }"
        :aria-label="score + ' 星' + (score === rating ? '，再次点击清除' : '')" :aria-pressed="score === rating" type="button" @click="archive.set('rating', id, score === rating ? 0 : score)">
        <Star :size="19" :fill="score <= rating ? 'currentColor' : 'none'" />
      </button>
    </div>
    <span v-if="archive.user && archive.pending" class="muted" role="status">{{ archive.pending }} 条记录待同步</span>
  </div>
</template>
