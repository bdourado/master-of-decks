<script setup>
import { ref, computed } from 'vue';
import { MIN_PLAYERS, MAX_PLAYERS, ROUND_OPTIONS } from '@/composables';
import CardBack from './CardBack.vue';
import Icon from './Icon.vue';
import OptionPicker from './OptionPicker.vue';

const props = defineProps({
  roomId: { type: String, required: true },
  players: { type: Array, required: true },
  selfId: { type: String, required: true },
  maxRounds: { type: Number, default: null } // null = no limit
});
const emit = defineEmits(['startGame', 'leaveRoom', 'addBot', 'removePlayer', 'setMaxRounds']);

const copied = ref(false);
const linkInput = ref(null);
const shareLink = computed(() => `${window.location.origin}${window.location.pathname}?room=${props.roomId}`);
const isHost = computed(() => !!props.players.find((p) => p.id === props.selfId)?.isHost);
const canStart = computed(() => props.players.filter((p) => !p.isDisconnected).length >= MIN_PLAYERS);

const copyLink = async () => {
  try {
    await navigator.clipboard.writeText(shareLink.value);
  } catch {
    // The clipboard API needs HTTPS; on a local network fall back to the old way.
    linkInput.value.select();
    if (!document.execCommand('copy')) return;
  }
  copied.value = true;
  setTimeout(() => (copied.value = false), 2000);
};
</script>

<template>
  <main class="lobby">
    <header>
      <h1>Backstage</h1>
      <p>Room <strong>{{ roomId }}</strong></p>
    </header>

    <ul class="seats" :aria-label="`Players, ${players.length} of ${MAX_PLAYERS}`">
      <li v-for="p in players" :key="p.id" class="seat taken" :class="{ me: p.id === selfId, away: p.isDisconnected }">
        <Icon :name="p.isBot ? 'bot' : 'pick'" class="avatar" />
        <b>{{ p.name }}</b>
        <span>{{ p.isDisconnected ? 'Offline' : p.id === selfId ? 'You' : p.isBot ? 'Bot' : 'Ready' }}</span>
        <Icon v-if="p.isHost" name="crown" class="host" />
        <button v-if="isHost && p.isBot" class="remove" :aria-label="`Remove ${p.name}`" @click="emit('removePlayer', p.id)">
          <Icon name="close" />
        </button>
      </li>
      <li v-for="i in MAX_PLAYERS - players.length" :key="`empty-${i}`" class="seat empty">
        <CardBack />
        <button v-if="isHost && i === 1" class="btn add" @click="emit('addBot')">Add bot</button>
      </li>
    </ul>

    <section class="plate panel">
      <div>
        <label for="link">Invite friends</label>
        <div class="share">
          <input id="link" ref="linkInput" class="field" readonly :value="shareLink" @focus="$event.target.select()" />
          <button class="btn" @click="copyLink">{{ copied ? 'Copied' : 'Copy link' }}</button>
        </div>
      </div>

      <template v-if="isHost">
        <OptionPicker
          :modelValue="maxRounds"
          legend="Rounds"
          :options="ROUND_OPTIONS"
          @update:modelValue="emit('setMaxRounds', $event)"
        />
        <button class="btn btn-blood start" :disabled="!canStart" @click="emit('startGame')">
          <Icon name="bolt" /> Start the show
        </button>
        <p v-if="!canStart" class="hint">You need at least {{ MIN_PLAYERS }} players. Invite someone or add a bot.</p>
      </template>
      <p v-else class="hint">{{ maxRounds ? `${maxRounds} rounds, most cards wins.` : 'No round limit: take every card to win.' }}</p>
      <p v-if="!isHost" class="hint">Waiting for the host to start the show.</p>

      <button class="btn btn-quiet" @click="emit('leaveRoom')">Leave room</button>
    </section>
  </main>
</template>

<style scoped>
.lobby { display: grid; align-content: center; justify-items: center; gap: 32px; min-height: 100dvh; padding: 32px 16px; }
header { text-align: center; }
h1 { font-family: var(--font-display); font-size: 68px; line-height: 1; text-shadow: 0 0 30px rgb(214 20 31 / .9); }
header p { font-size: 24px; }
header strong { color: #ffb26b; font-size: 32px; letter-spacing: .12em; }
.seats { display: flex; flex-wrap: wrap; justify-content: center; gap: 16px; }
.seat { position: relative; width: 156px; aspect-ratio: 5 / 7; }
.taken {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 10px;
  border: 6px solid #0e0c0d;
  border-radius: 12px;
  background: radial-gradient(120% 90% at 50% 45%, transparent 55%, rgb(110 70 25 / .38)), var(--bone);
  color: var(--ink);
  text-align: center;
  box-shadow: 0 14px 30px rgb(0 0 0 / .7);
  animation: land .35s cubic-bezier(.2, .9, .3, 1.2);
}
.me { box-shadow: 0 0 0 2px var(--ember), 0 14px 30px rgb(0 0 0 / .7); }
.away { filter: grayscale(1) brightness(.6); }
.avatar { margin-bottom: 8px; font-size: 54px; color: var(--blood); }
.taken b { max-width: 100%; font-family: var(--font-display); font-size: 25px; font-weight: 400; line-height: 1; overflow-wrap: anywhere; }
.taken span { font-weight: 600; }
.host { position: absolute; top: 8px; left: 8px; font-size: 22px; }
.remove { position: absolute; top: 0; right: 0; display: grid; place-items: center; width: 44px; height: 44px; font-size: 16px; }
.remove:hover { color: var(--blood); }
.empty .card-back { opacity: .28; }
.add { position: absolute; inset: 50% 14px auto; transform: translateY(-50%); }
.add:active:not(:disabled) { transform: translateY(calc(-50% + 3px)); }
.panel { display: grid; gap: 14px; width: min(480px, 100%); padding: 26px; }
.panel > div > label { display: block; margin-bottom: 6px; font-weight: 700; }
.share { display: flex; gap: 8px; }
.share .field { font-size: 17px; }
.share .btn { flex: none; min-width: 112px; }
.start { min-height: 58px; font-size: 24px; }
.hint { color: #d0c8bb; text-align: center; }
@keyframes land { from { opacity: 0; transform: translateY(-40px) rotate(-8deg); } }
@media (max-width: 640px) {
  .lobby { gap: 22px; }
  h1 { font-size: 54px; }
  .seats { gap: 10px; }
  .seat { width: calc((100% - 20px) / 3); min-width: 100px; }
  .taken { padding: 4px; border-width: 4px; }
  .avatar { font-size: 36px; }
  .taken b { font-size: 20px; }
  .add { inset: 50% 6px auto; padding: 6px; font-size: 16px; }
}
</style>
