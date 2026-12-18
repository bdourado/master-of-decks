<script setup>
import { formatAttrValue } from '@/composables';
import AlbumCover from './AlbumCover.vue';
import CardBack from './CardBack.vue';

defineProps({
  owner: { type: String, required: true },
  card: { type: Object, required: true },
  value: { type: Number, required: true },
  attribute: { type: String, required: true },
  outcome: { type: String, required: true }, // 'won' | 'lost' | 'tied'
  delay: { type: Number, default: 0 }
});
</script>

<template>
  <figure class="battle" :class="outcome" :style="{ '--delay': `${delay}ms` }">
    <figcaption>{{ owner }}</figcaption>
    <div class="flip">
      <CardBack class="back" />
      <div class="front">
        <strong>{{ card.band }}</strong>
        <AlbumCover :card="card" class="cover" />
        <span class="album">{{ card.album }}</span>
        <b>{{ formatAttrValue(attribute, value) }}</b>
      </div>
    </div>
  </figure>
</template>

<style scoped>
.battle { width: 168px; perspective: 900px; }
figcaption {
  overflow: hidden;
  margin-bottom: 8px;
  font-size: 18px;
  font-weight: 700;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.flip {
  position: relative;
  aspect-ratio: 5 / 7.6;
  transform-style: preserve-3d;
  animation: flip .55s var(--delay) cubic-bezier(.3, .8, .4, 1) backwards;
}
.back, .front { position: absolute; inset: 0; height: 100%; backface-visibility: hidden; }
.back { transform: rotateY(180deg); }
.front {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 9px;
  border: 5px solid #0e0c0d;
  border-radius: 11px;
  background: radial-gradient(120% 90% at 50% 45%, transparent 55%, rgb(110 70 25 / .38)), var(--bone);
  color: var(--ink);
  text-align: center;
}
strong {
  overflow: hidden;
  width: 100%;
  font-family: var(--font-display);
  font-size: 20px;
  font-weight: 400;
  line-height: 1.1;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cover { flex: 1; width: 100%; min-height: 0; }
.album {
  overflow: hidden;
  width: 100%;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.1;
  text-overflow: ellipsis;
  white-space: nowrap;
}
b { font-size: 30px; font-weight: 800; line-height: 1; white-space: nowrap; }

.won .front { animation: ignite .4s 1.1s both; }
.won b { color: var(--blood); }
.lost { animation: fade .4s 1.1s both; }

@keyframes flip { from { transform: rotateY(180deg) translateY(-30px); } }
@keyframes ignite { to { box-shadow: 0 0 0 3px var(--ember), 0 0 44px rgb(255 122 26 / .7); } }
@keyframes fade { to { filter: grayscale(.8) brightness(.55); } }

@media (max-width: 900px) { .battle { width: clamp(100px, 29vw, 150px); } b { font-size: 25px; } }
@media (max-width: 480px) {
  .front { padding: 6px; border-width: 4px; }
  strong { font-size: 17px; }
  .album { font-size: 14px; }
  b { font-size: 21px; }
}
</style>
