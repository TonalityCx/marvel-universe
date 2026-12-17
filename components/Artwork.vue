<script setup lang="ts">
import { Film } from 'lucide-vue-next'

defineOptions({ name: 'MediaArtwork' })

const props = withDefaults(defineProps<{ src?: string | null, alt: string, wide?: boolean, eager?: boolean }>(), {
  src: null, wide: false, eager: false,
})
const failed = ref(false)
const image = ref<HTMLImageElement | null>(null)
onMounted(() => {
  if (image.value?.complete && !image.value.naturalWidth) failed.value = true
})
watch(() => props.src, () => { failed.value = false })
</script>

<template>
  <div class="artwork" :class="{ 'artwork-wide': wide }">
    <img v-if="src && !failed" ref="image" :src="src" :alt="alt" :loading="eager ? 'eager' : 'lazy'" :fetchpriority="eager ? 'high' : undefined" decoding="async" @error="failed = true">
    <div v-else class="artwork-empty" :aria-label="alt ? alt + '暂不可用' : undefined" :role="alt ? 'img' : undefined" :aria-hidden="alt ? undefined : true">
      <Film :size="30" :stroke-width="1.15" />
    </div>
  </div>
</template>
