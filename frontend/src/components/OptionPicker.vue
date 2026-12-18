<script setup>
import { useId } from 'vue';

defineProps({
  legend: { type: String, required: true },
  options: { type: Array, required: true } // [{ value, label }]
});
const model = defineModel({ required: true });
const name = useId();
</script>

<template>
  <fieldset>
    <legend>{{ legend }}</legend>
    <label v-for="o in options" :key="o.label" :class="{ on: model === o.value }">
      <input v-model="model" type="radio" :name="name" :value="o.value" />{{ o.label }}
    </label>
  </fieldset>
</template>

<style scoped>
fieldset { display: flex; gap: 8px; min-width: 0; }
legend { margin-bottom: 6px; font-weight: 600; }
label {
  position: relative;
  flex: 1 0 auto;
  display: grid;
  place-items: center;
  min-width: 44px;
  height: 48px;
  padding: 0 8px;
  border: 1px solid #4a4546;
  border-radius: 4px;
  background: #0a090a;
  font-size: 20px;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
}
label.on { border-color: var(--bone); background: var(--bone); color: var(--ink); }
label:focus-within { outline: 3px solid var(--ember); outline-offset: 2px; }
input { position: absolute; opacity: 0; pointer-events: none; }
</style>
