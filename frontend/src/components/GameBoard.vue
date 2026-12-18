<script setup>
import { computed, ref, watch } from 'vue';
import { ATTR_LABELS, REACTION_EMOJIS, formatAttrValue, useTurnTimer } from '@/composables';
import AlbumCard from './AlbumCard.vue';
import BattleCard from './BattleCard.vue';
import CardBack from './CardBack.vue';
import Icon from './Icon.vue';

const props = defineProps({
  roomState: { type: Object, required: true },
  selfId: { type: String, required: true },
  reactions: { type: Array, default: () => [] }
});
const emit = defineEmits([
  'selectAttribute', 'revealCard', 'nextRound', 'guess', 'react', 'backToLobby', 'leaveRoom'
]);

const { secondsLeft, fraction } = useTurnTimer(() => props.roomState);

const phase = computed(() => props.roomState.roundStatus);
const players = computed(() => props.roomState.players);
const me = computed(() => players.value.find((p) => p.id === props.selfId));
const active = computed(() => players.value.find((p) => p.id === props.roomState.activePlayerId));
const alive = computed(() => players.value.filter((p) => !p.isEliminated));
const isOut = computed(() => !me.value || me.value.isEliminated);
const isMyTurn = computed(() => active.value?.id === props.selfId);
const results = computed(() => (phase.value === 'resolved' ? props.roomState.roundResults : null));
const isOver = computed(() => !!results.value?.gameOver);
const attribute = computed(() => ATTR_LABELS[props.roomState.selectedAttribute] ?? '');
const myBet = computed(() => results.value?.spectatorResults.find((r) => r.playerId === props.selfId));

// Same seating order as the table, with me first.
const duel = computed(() => {
  const reveal = results.value?.cardsReveal ?? {};
  return Object.entries(reveal)
    .map(([id, entry]) => ({ id, ...entry }))
    .sort((a, b) => (b.id === props.selfId) - (a.id === props.selfId));
});
const outcomeOf = (id) => (results.value.isTie ? 'tied' : results.value.winnerId === id ? 'won' : 'lost');
const nameOf = (id, name) => (id === props.selfId ? 'You' : name);

const roundLabel = computed(() => {
  const { roundNumber, maxRounds } = props.roomState;
  if (!maxRounds) return `Round ${roundNumber}`;
  return roundNumber > maxRounds ? `Extra round ${roundNumber - maxRounds}` : `Round ${roundNumber}/${maxRounds}`;
});

const riffArmed = ref(false);
const confirmLeave = ref(false);
watch(() => props.roomState.roundNumber, () => (riffArmed.value = false));

const choose = (key) => emit('selectAttribute', { attribute: key, usePowerRiff: riffArmed.value });
const leave = () => {
  if (isOver.value || isOut.value || confirmLeave.value) return emit('leaveRoom');
  confirmLeave.value = true;
  setTimeout(() => (confirmLeave.value = false), 3000);
};

const headline = computed(() => {
  if (isOver.value) {
    if (!results.value.gameWinnerId) return 'Nobody survived the show';
    return results.value.gameWinnerId === props.selfId
      ? 'You are the Master of Decks'
      : `${results.value.gameWinner} is the Master of Decks`;
  }
  if (results.value) {
    if (results.value.isTie) return 'It’s a tie';
    return results.value.winnerId === props.selfId ? 'You win the round' : `${results.value.winnerName} wins the round`;
  }
  if (phase.value === 'revealing') return `${attribute.value} on the table`;
  return isMyTurn.value ? 'Your turn' : `${active.value?.name ?? ''} is choosing`;
});

const detail = computed(() => {
  const r = results.value;
  if (isOver.value && r.byRoundLimit) {
    const cards = players.value.find((p) => p.id === r.gameWinnerId)?.cardCount;
    return `Most cards after ${props.roomState.roundNumber} rounds: ${cards}`;
  }
  if (isOver.value) return duel.value.length ? `Last duel: ${attribute.value.toLowerCase()}` : 'Everyone else left the stage.';
  if (r) {
    const best = `${attribute.value} ${formatAttrValue(r.attribute, r.bestValue)}`;
    if (r.isTie) return `${best}. The cards go to the Limbo.`;
    const parts = [best, `${r.wonCount} cards taken`];
    if (r.stolenCount) parts.push(`${r.stolenCount} stolen by the Power Riff`);
    if (r.suddenDeath) parts.unshift('Sudden death');
    return parts.join(' · ');
  }
  if (phase.value === 'revealing') {
    return props.roomState.powerRiffBy ? `${nameOf(active.value?.id, active.value?.name)} played a Power Riff` : `Chosen by ${isMyTurn.value ? 'you' : active.value?.name}`;
  }
  return isMyTurn.value ? 'Pick the attribute that will win this round.' : 'Get your card ready.';
});

const statusOf = (p) => {
  if (p.isEliminated) return 'Out';
  if (p.isDisconnected) return 'Offline';
  if (isOver.value) return p.id === results.value.gameWinnerId ? 'Winner' : 'Defeated';
  if (phase.value === 'choosing') return p.id === active.value?.id ? 'Choosing' : 'Waiting';
  return p.isReady ? 'Ready' : 'Waiting';
};
const reactionOf = (id) => props.reactions.findLast((r) => r.playerId === id);
</script>

<template>
  <div class="board">
    <header class="bar">
      <span class="logo">Master of Decks</span>
      <span class="room">Room {{ roomState.id }} · {{ roundLabel }}</span>
      <button class="btn btn-quiet" @click="leave">{{ confirmLeave ? 'Tap again to leave' : 'Leave' }}</button>
    </header>

    <ul class="table">
      <li
        v-for="p in players"
        :key="p.id"
        class="seat"
        :class="{ turn: p.id === active?.id && !isOver, out: p.isEliminated, me: p.id === selfId }"
      >
        <div class="pile">
          <CardBack v-if="p.cardCount > 2" />
          <CardBack v-if="p.cardCount > 1" />
          <CardBack v-if="p.cardCount > 0" />
          <Icon v-else name="skull" />
        </div>
        <div class="who">
          <b>{{ nameOf(p.id, p.name) }}</b>
          <span>{{ statusOf(p) }}</span>
        </div>
        <strong :aria-label="`${p.cardCount} cards`">{{ p.cardCount }}</strong>
        <Transition name="pop">
          <span v-if="reactionOf(p.id)" :key="reactionOf(p.id).key" class="bubble">{{ reactionOf(p.id).emoji }}</span>
        </Transition>
      </li>
    </ul>

    <section class="call" aria-live="polite">
      <h1 :class="{ hot: isMyTurn && phase === 'choosing', final: isOver }">{{ headline }}</h1>
      <p>{{ detail }}</p>
    </section>
    <div class="fuse" :class="{ idle: secondsLeft === null, low: secondsLeft !== null && secondsLeft <= 5 }" aria-hidden="true">
      <i :style="{ width: `${fraction * 100}%` }" /><span>{{ secondsLeft }}</span>
    </div>

    <!-- Results: every card played this round, side by side -->
    <main v-if="results" class="results">
      <div v-if="!duel.length" class="trophy" aria-hidden="true">
        <CardBack v-for="i in 5" :key="i" :style="{ '--i': i - 3 }" />
      </div>
      <div v-else class="duel">
        <BattleCard
          v-for="(entry, i) in duel"
          :key="`${roomState.roundNumber}-${entry.id}`"
          :owner="nameOf(entry.id, entry.playerName)"
          :card="entry.card"
          :value="entry.value"
          :attribute="results.attribute"
          :outcome="outcomeOf(entry.id)"
          :delay="i * 130"
        />
      </div>
      <p v-if="myBet" class="bet">{{ myBet.correct ? 'You called it.' : 'Wrong bet.' }} Score: {{ myBet.score }}</p>

      <div v-if="isOver" class="actions">
        <button v-if="me?.isHost" class="btn btn-blood" @click="emit('backToLobby')">Play again</button>
        <p v-else>The host can reopen the room for another show.</p>
        <button class="btn" @click="emit('leaveRoom')">Main menu</button>
      </div>
      <button v-else-if="!isOut" class="btn btn-blood next" :disabled="me.isReady" @click="emit('nextRound')">
        {{ me.isReady ? 'Waiting for the others' : 'Next round' }}
      </button>
      <button v-else-if="alive.every((p) => p.isBot)" class="btn next" @click="emit('nextRound')">Next round</button>
    </main>

    <main v-else class="arena">
      <aside class="limbo">
        <div class="limbo-pile" :class="{ empty: !roomState.limboCount }">
          <CardBack v-for="i in Math.max(1, Math.min(4, roomState.limboCount))" :key="i" :style="{ '--i': i }" />
        </div>
        <div>
          <h2>Limbo</h2>
          <p v-if="roomState.limboCount">{{ roomState.limboCount }} {{ roomState.limboCount === 1 ? 'card goes' : 'cards go' }} to the next winner</p>
          <p v-else>Tied cards wait here</p>
        </div>
      </aside>

      <div v-if="isOut" class="plate crowd">
        <Icon name="skull" class="big" />
        <h2>You’re out of cards</h2>
        <template v-if="phase === 'revealing'">
          <p>Who takes this round?</p>
          <button
            v-for="p in alive"
            :key="p.id"
            class="btn"
            :class="{ 'btn-blood': roomState.myGuess === p.id }"
            :aria-pressed="roomState.myGuess === p.id"
            @click="emit('guess', p.id)"
          >{{ p.name }}</button>
        </template>
        <p v-else>Stay in the crowd and bet on each round’s winner.</p>
        <p v-if="me?.spectatorScore">Score: {{ me.spectatorScore }}</p>
      </div>
      <AlbumCard
        v-else-if="me.topCard"
        :key="me.topCard.id"
        class="mine"
        :card="me.topCard"
        :selected="roomState.selectedAttribute"
        :playable="isMyTurn && phase === 'choosing'"
        @select="choose"
      />

      <aside class="side">
        <button
          v-if="phase === 'revealing' && !isOut"
          class="btn btn-blood reveal"
          :disabled="me.isReady"
          @click="emit('revealCard')"
        >{{ me.isReady ? 'Waiting for the others' : 'Reveal my card' }}</button>
        <template v-else-if="phase === 'choosing' && isMyTurn && me.powerRiffAvailable">
          <button class="btn riff" :class="{ armed: riffArmed }" :aria-pressed="riffArmed" @click="riffArmed = !riffArmed">
            <Icon name="bolt" /> {{ riffArmed ? 'Power Riff armed' : 'Power Riff' }}
          </button>
          <p>Once per game: win this round and steal an extra card from each rival.</p>
        </template>
      </aside>
    </main>

    <footer class="reactions">
      <button v-for="emoji in REACTION_EMOJIS" :key="emoji" :aria-label="`React with ${emoji}`" @click="emit('react', emoji)">{{ emoji }}</button>
    </footer>
  </div>
</template>

<style scoped>
.board { display: flex; flex-direction: column; min-height: 100dvh; max-width: 1180px; margin: auto; padding: 0 16px 10px; }
.bar { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 52px; }
.bar .logo { font-size: 30px; white-space: nowrap; }
.room { color: #c2bbb0; font-size: 17px; }
.bar .btn { padding-inline: 8px; }

.table { display: flex; justify-content: center; gap: 10px; }
.seat {
  position: relative;
  flex: 0 1 220px;
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding: 8px 12px;
  border: 1px solid var(--edge);
  border-radius: 6px;
  background: linear-gradient(#211e1fee, #131112ee);
}
.seat.turn { border-color: var(--ember); box-shadow: 0 0 22px rgb(255 122 26 / .4); }
.seat.out { opacity: .55; }
.pile { position: relative; display: grid; place-items: center; width: 34px; height: 48px; flex: none; font-size: 28px; }
.pile .card-back { position: absolute; width: 32px; }
.pile .card-back:nth-child(1) { transform: rotate(-9deg); }
.pile .card-back:nth-child(2) { transform: rotate(7deg); }
.pile .card-back:last-child { transform: none; }
.who { flex: 1; min-width: 0; line-height: 1.15; }
.who b, .who span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.who b { font-weight: 700; }
.who span { color: #bdb5a9; font-size: 16px; }
.me .who b, .turn .who span { color: #ffb26b; }
.seat strong { font-size: 28px; font-weight: 800; font-variant-numeric: tabular-nums; }
.bubble { position: absolute; bottom: -34px; left: 50%; z-index: 5; font-size: 38px; line-height: 1; filter: drop-shadow(0 3px 5px #000); }
.pop-enter-active { animation: pop .3s; }
.pop-leave-active { transition: opacity .3s; }
.pop-leave-to { opacity: 0; }

.call { margin-top: 14px; text-align: center; }
h1 { font-family: var(--font-display); font-size: clamp(34px, 5vw, 50px); line-height: 1; text-shadow: 0 3px 12px #000, 0 0 30px rgb(214 20 31 / .8); }
h1.hot { color: #ffb26b; }
h1.final { font-size: clamp(42px, 7vw, 76px); }
.call p { font-size: 19px; text-shadow: 0 1px 6px #000; }

/* The time left burns like a fuse. */
.fuse { display: flex; align-items: center; width: min(420px, 80%); height: 24px; margin: 4px auto 10px; }
.fuse i { position: relative; height: 4px; margin-left: auto; background: repeating-linear-gradient(90deg, #8d8068 0 5px, #5e5543 5px 8px); transition: width .2s linear; }
.fuse i::before { content: ''; position: absolute; top: -5px; left: -7px; width: 14px; height: 14px; border-radius: 50%; background: radial-gradient(#fff, #ffc14d 40%, transparent 70%); box-shadow: 0 0 16px 4px rgb(255 122 26 / .8); }
.fuse span { width: 34px; font-weight: 800; text-align: right; font-variant-numeric: tabular-nums; }
.fuse.idle { visibility: hidden; }
.fuse.low span { color: #ff6a5c; }

.arena { flex: 1; display: grid; grid-template-columns: 1fr minmax(0, 340px) 1fr; align-items: center; justify-items: center; gap: 24px; }
.mine { animation: draw .4s cubic-bezier(.2, .9, .3, 1.1); }
.limbo { display: grid; justify-items: center; gap: 14px; text-align: center; }
.limbo h2, .crowd h2 { font-family: var(--font-display); font-size: 30px; line-height: 1; }
.limbo p, .side p { max-width: 210px; color: #d0c8bb; text-shadow: 0 1px 6px #000; }
.limbo-pile { position: relative; width: 92px; height: 129px; }
.limbo-pile .card-back { position: absolute; transform: rotate(calc((var(--i) - 2) * 11deg)); }
.limbo-pile.empty { opacity: .22; filter: grayscale(1); }
.side { display: grid; justify-items: center; gap: 10px; text-align: center; }
.reveal { min-height: 64px; min-width: 210px; font-size: 24px; animation: throb 1.2s infinite alternate; }
.reveal:disabled { animation: none; }
.riff.armed { border-color: #ffc28c; background: linear-gradient(#ff9440, #c74c00); color: #1b0a00; box-shadow: 0 0 30px rgb(255 122 26 / .7), 0 3px 0 #000; }
.crowd { display: grid; gap: 12px; width: 100%; padding: 32px 26px; text-align: center; }
.big { margin: auto; font-size: 76px; color: var(--blood); }

.results { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 22px; }
.duel { display: flex; flex-wrap: wrap; justify-content: center; gap: 18px; }
.trophy { position: relative; width: 150px; height: 220px; }
.trophy .card-back { position: absolute; transform-origin: 50% 130%; transform: rotate(calc(var(--i) * 14deg)); }
.next { min-width: 220px; }
.actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 12px; }
.bet { font-weight: 700; }

.reactions { display: flex; justify-content: center; gap: 4px; margin-top: 10px; }
.reactions button { width: 44px; height: 44px; border-radius: 50%; font-size: 24px; transition: transform .12s; }
.reactions button:hover { transform: scale(1.25); }

@keyframes pop { from { transform: scale(.2) translateY(-20px); } }
@keyframes draw { from { opacity: 0; transform: translateY(70px) rotate(5deg); } }
@keyframes throb { to { box-shadow: 0 0 34px rgb(224 50 59 / .8), 0 3px 0 #000; } }

@media (max-width: 900px) {
  .arena { display: flex; flex-direction: column; justify-content: flex-start; gap: 12px; }
  .limbo { display: flex; order: 2; text-align: left; }
  .limbo-pile { width: 34px; height: 48px; flex: none; }
  .limbo h2 { font-size: 22px; }
  .side { display: flex; justify-content: center; order: -1; width: 100%; }
  .riff { flex: none; }
  .side:empty { display: none; }
  .side p { max-width: 210px; font-size: 16px; line-height: 1.1; text-align: left; }
  .reveal { width: min(340px, 100%); }
  .table { gap: 6px; }
  .seat { flex: 1 1 0; flex-direction: column; gap: 2px; padding: 6px 4px; text-align: center; }
  .pile { display: none; }
  .who { width: 100%; }
  .who b { font-size: 16px; }
  .who span { font-size: 14px; }
  .seat strong { font-size: 22px; line-height: 1; }
}
@media (max-width: 560px) {
  .board { padding-inline: 10px; }
  .bar .logo { font-size: 22px; }
  .room { font-size: 15px; text-align: center; line-height: 1.1; }
  .call { margin-top: 10px; }
  .duel { gap: 10px; }
}
</style>
