<script setup>
import { ref, watch } from 'vue';
import Icon from './Icon.vue';

const props = defineProps({ card: { type: Object, required: true } });
const failed = ref(false);
watch(() => props.card.cover, () => (failed.value = false));
</script>

<template>
  <div class="cover">
    <img
      v-if="!failed"
      :key="card.cover"
      :src="card.cover"
      :alt="`Cover of ${card.album}`"
      referrerpolicy="no-referrer"
      draggable="false"
      @error="failed = true"
    />
    <Icon v-else name="skull" class="fallback" />
  </div>
</template>

<style scoped>
.cover {
  display: grid;
  place-items: center;
  overflow: hidden;
  border: 2px solid var(--ink);
  background: radial-gradient(circle, #5c0910, #17110f);
}
img { width: 100%; height: 100%; min-height: 0; object-fit: cover; }
.fallback { font-size: 72px; color: var(--bone); }
</style>
