<script setup>
import { VALID_ATTRIBUTES, ATTR_LABELS, METER_NOTCHES, formatAttrValue, getNotches } from '@/composables';
import AlbumCover from './AlbumCover.vue';
import Icon from './Icon.vue';

defineProps({
  card: { type: Object, required: true },
  selected: { type: String, default: null },
  playable: { type: Boolean, default: false }
});
defineEmits(['select']);
</script>

<template>
  <article class="card" :class="{ playable }">
    <div class="face">
      <div class="corner" aria-hidden="true">’{{ String(card.year).slice(2) }}<Icon name="pick" /></div>
      <div class="corner flipped" aria-hidden="true">’{{ String(card.year).slice(2) }}<Icon name="pick" /></div>

      <header>
        <h2>{{ card.band }}</h2>
        <p>{{ card.album }}</p>
      </header>

      <div class="art">
        <AlbumCover :card="card" class="cover" />
        <span v-if="card.special" class="wild" title="Fights every attribute with the strength of its best one">
          <Icon name="bolt" /> Wildcard
        </span>
      </div>

      <div class="rows">
        <button
          v-for="key in VALID_ATTRIBUTES"
          :key="key"
          type="button"
          class="row"
          :class="{ selected: selected === key }"
          :disabled="!playable"
          @click="$emit('select', key)"
        >
          <Icon :name="key" class="row-icon" />
          <span class="label">{{ ATTR_LABELS[key] }}<small v-if="key === 'year'">oldest wins</small></span>
          <span class="meter" aria-hidden="true">
            <i
              v-for="n in METER_NOTCHES"
              :key="n"
              :class="{ on: n <= getNotches(card.attributePercentiles[key]) }"
              :style="{ height: `${5 + n}px` }"
            />
          </span>
          <b>{{ formatAttrValue(key, card.attributes[key]) }}</b>
        </button>
      </div>
    </div>
  </article>
</template>

<style scoped>
.card {
  width: min(340px, 100%);
  padding: 8px;
  border-radius: 16px;
  background: linear-gradient(135deg, #4a4647, #0e0c0d 30%, #0e0c0d 70%, #4a4647);
  box-shadow: 0 24px 50px rgb(0 0 0 / .8);
  transition: box-shadow .3s;
}
.playable { box-shadow: 0 24px 50px rgb(0 0 0 / .8), 0 0 0 2px var(--ember), 0 0 46px rgb(255 122 26 / .45); }
.face {
  position: relative;
  padding: 10px 12px 12px;
  border-radius: 9px;
  color: var(--ink);
  background:
    radial-gradient(120% 90% at 50% 45%, transparent 55%, rgb(110 70 25 / .38)),
    var(--bone);
  box-shadow: inset 0 0 0 4px var(--bone), inset 0 0 0 5px var(--ink);
}
.corner {
  position: absolute;
  top: 12px;
  left: 13px;
  display: grid;
  justify-items: center;
  font-family: var(--font-display);
  font-size: 25px;
  line-height: .95;
  color: var(--blood);
}
.corner .icon { font-size: 15px; }
.corner.flipped { inset: 12px 13px auto auto; }
header { padding: 0 34px; text-align: center; }
h2 {
  overflow: hidden;
  font-family: var(--font-display);
  font-size: 29px;
  line-height: 1.1;
  white-space: nowrap;
  text-overflow: ellipsis;
}
header p {
  overflow: hidden;
  min-height: 21px;
  font-size: 17px;
  font-weight: 700;
  line-height: 1.2;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.art { position: relative; margin: 6px 0 8px; }
.cover { height: 190px; }
.wild {
  position: absolute;
  bottom: 8px;
  left: 8px;
  padding: 2px 8px;
  background: var(--ink);
  color: #ffb26b;
  font-size: 16px;
  font-weight: 700;
}
.rows { border-top: 2px solid var(--ink); }
.row {
  display: grid;
  grid-template-columns: 22px 1fr auto 74px;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 40px;
  padding: 3px 6px;
  border-bottom: 1px solid rgb(23 17 15 / .4);
  color: inherit;
  text-align: left;
  transition: background .12s, color .12s;
}
.row:last-child { border-bottom: 0; }
.row-icon { font-size: 19px; }
.label { font-size: 18px; font-weight: 700; line-height: 1; }
.label small { display: block; font-size: 13px; font-weight: 600; opacity: .8; }
.meter { display: flex; align-items: flex-end; gap: 2px; }
.meter i { width: 4px; background: currentColor; opacity: .2; }
.meter i.on { opacity: 1; }
.row b { white-space: nowrap; font-size: 21px; font-weight: 800; text-align: right; font-variant-numeric: tabular-nums; }
.playable .row:hover { background: var(--ink); color: var(--bone); }
.row.selected { background: var(--blood); color: #fff6e6; }

@media (max-height: 820px) { .cover { height: 150px; } }
@media (max-width: 640px) { .cover { height: 128px; } }
</style>
