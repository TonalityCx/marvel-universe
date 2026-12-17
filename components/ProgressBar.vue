<script setup lang="ts">
const props = defineProps<{ value: number, label: string }>()
</script>
<template>
  <div class="progress-track" role="progressbar" :aria-label="props.label" :aria-valuenow="props.value" aria-valuemin="0" aria-valuemax="100">
    <div :style="{ width: props.value + '%' }" />
  </div>
</template>
