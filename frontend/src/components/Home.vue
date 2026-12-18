<script setup>
import { ref, watch, computed } from 'vue';
import { MIN_PLAYERS, MAX_PLAYERS, ROUND_OPTIONS, DEFAULT_ROUND_LIMIT, STORAGE_KEYS } from '@/composables';
import CardBack from './CardBack.vue';
import Icon from './Icon.vue';
import OptionPicker from './OptionPicker.vue';

const props = defineProps({ initialRoomId: { type: String, default: '' } });
const emit = defineEmits(['createRoom', 'joinRoom']);

const nickname = ref(localStorage.getItem(STORAGE_KEYS.nickname) || '');
const roomId = ref(props.initialRoomId);
const bots = ref(2);
const maxRounds = ref(DEFAULT_ROUND_LIMIT);
const botOptions = Array.from({ length: MAX_PLAYERS - 1 }, (_, i) => ({ value: i + 1, label: `${i + 1}` }));
const nameInput = ref(null);
const nameMissing = ref(false);
const hasCode = computed(() => roomId.value.trim().length === 6);

watch(() => props.initialRoomId, (value) => (roomId.value = value));

/** Runs the action with a valid nickname, or points at the field that is missing. */
const withName = (action) => {
  const name = nickname.value.trim();
  nameMissing.value = !name;
  if (!name) return nameInput.value.focus();
  localStorage.setItem(STORAGE_KEYS.nickname, name);
  action(name);
};

const playBots = () => withName((name) => emit('createRoom', { name, bots: bots.value, maxRounds: maxRounds.value }));
const create = () => withName((name) => emit('createRoom', { name }));
const join = () => {
  if (hasCode.value) withName((name) => emit('joinRoom', { name, roomId: roomId.value.trim().toUpperCase() }));
};
</script>

<template>
  <main class="home">
    <section class="hero">
      <div class="fan" aria-hidden="true">
        <CardBack v-for="i in 5" :key="i" :style="{ '--i': i - 3 }" />
      </div>
      <h1 class="logo">Master<br />of Decks</h1>
      <p>50 legendary metal albums. Pick your strongest attribute, crush the other cards and take them all.</p>
    </section>

    <section class="plate panel">
      <div>
        <label for="nickname">Your stage name</label>
        <input
          id="nickname"
          ref="nameInput"
          v-model="nickname"
          class="field"
          maxlength="15"
          autocomplete="nickname"
          placeholder="Hetfield, Dio, Lemmy…"
          :aria-invalid="nameMissing"
          @input="nameMissing = false"
        />
        <p v-if="nameMissing" class="missing">Enter a stage name first.</p>
      </div>

      <form v-if="initialRoomId" class="block" @submit.prevent="join">
        <h2>You’re invited to room {{ initialRoomId }}</h2>
        <button class="btn btn-blood wide">Join the band</button>
      </form>

      <form class="block" @submit.prevent="playBots">
        <h2>Play against bots</h2>
        <OptionPicker v-model="bots" legend="Opponents" :options="botOptions" />
        <OptionPicker v-model="maxRounds" legend="Rounds" :options="ROUND_OPTIONS" />
        <button class="btn wide" :class="{ 'btn-blood': !initialRoomId }"><Icon name="bolt" /> Start the show</button>
      </form>

      <div class="block">
        <h2>Play online</h2>
        <p class="hint">{{ MIN_PLAYERS }} to {{ MAX_PLAYERS }} players. Open a room and send the link, or enter a code.</p>
        <button class="btn wide" @click="create">Create a room</button>
        <form class="join" @submit.prevent="join">
          <input
            v-model="roomId"
            class="field code"
            maxlength="6"
            autocomplete="off"
            aria-label="Room code"
            placeholder="Room code"
          />
          <button class="btn" :disabled="!hasCode">Join</button>
        </form>
      </div>
    </section>

    <footer>Developed by Bruno Moura Dourado</footer>
  </main>
</template>

<style scoped>
.home {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 430px);
  align-items: center;
  gap: 24px 72px;
  max-width: 1120px;
  min-height: 100dvh;
  margin: auto;
  padding: 32px 24px 16px;
}
.hero { text-align: center; }
.fan { position: relative; height: 250px; }
.fan .card-back {
  position: absolute;
  bottom: -60px;
  left: calc(50% - 75px);
  width: 150px;
  transform-origin: 50% 130%;
  transform: rotate(calc(var(--i) * 15deg));
  animation: deal .7s cubic-bezier(.2, .9, .3, 1.1) backwards;
}
.logo { position: relative; font-size: clamp(76px, 10.500vw, 136px); }
.hero p { max-width: 430px; margin: 22px auto 0; font-size: 21px; text-shadow: 0 2px 8px #000; }
.panel { display: grid; gap: 20px; padding: 28px; }
.panel > div > label { display: block; margin-bottom: 6px; font-weight: 700; }
.missing { margin-top: 6px; color: #ff8d7d; font-weight: 600; }
.block { display: grid; gap: 12px; padding-top: 18px; border-top: 1px solid var(--edge); }
h2 { font-family: var(--font-display); font-size: 30px; line-height: 1; }
.hint { color: #c2bbb0; }
.wide { width: 100%; }
.join { display: flex; gap: 8px; }
.code { text-transform: uppercase; }
.code::placeholder { text-transform: none; }
footer { grid-column: 1 / -1; color: #9b9596; font-size: 16px; text-align: center; }

@keyframes deal { from { opacity: 0; transform: rotate(0) translateY(60px); } }

@media (max-width: 860px) {
  .home { grid-template-columns: minmax(0, 460px); justify-content: center; padding: 16px 16px 12px; }
  .fan { height: 130px; }
  .fan .card-back { left: calc(50% - 45px); bottom: -36px; width: 90px; }
  .logo { font-size: clamp(64px, 21vw, 100px); }
  .hero p { margin-top: 14px; font-size: 19px; }
  .panel { padding: 24px 20px; }
}
</style>
