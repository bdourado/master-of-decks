<script setup>
import { useSocket, useGameSession } from '@/composables';
import { Home, Lobby, GameBoard } from '@/components';

const { isConnected, emit, on } = useSocket();
const { selfId, initialRoomId, roomState, errorMsg, reactions, leaveRoom } = useGameSession({ emit, on });
</script>

<template>
  <div class="stage">
    <div class="notices" role="status">
      <p v-if="!isConnected">Connecting to the server…</p>
      <p v-if="errorMsg" class="error">{{ errorMsg }}</p>
    </div>

    <Home
      v-if="!roomState"
      :initialRoomId="initialRoomId"
      @createRoom="emit('createRoom', $event)"
      @joinRoom="emit('joinRoom', $event)"
    />
    <Lobby
      v-else-if="roomState.status === 'lobby'"
      :roomId="roomState.id"
      :players="roomState.players"
      :selfId="selfId"
      :maxRounds="roomState.maxRounds"
      @setMaxRounds="emit('setMaxRounds', { maxRounds: $event })"
      @startGame="emit('startGame')"
      @leaveRoom="leaveRoom"
      @addBot="emit('addBot')"
      @removePlayer="emit('removePlayer', { playerId: $event })"
    />
    <GameBoard
      v-else
      :roomState="roomState"
      :selfId="selfId"
      :reactions="reactions"
      @selectAttribute="emit('selectAttribute', $event)"
      @revealCard="emit('revealCard')"
      @nextRound="emit('nextRound')"
      @guess="emit('spectatorGuess', { predictedWinnerId: $event })"
      @react="emit('sendReaction', { emoji: $event })"
      @backToLobby="emit('backToLobby')"
      @leaveRoom="leaveRoom"
    />
  </div>
</template>

<style scoped>
.notices {
  position: fixed;
  top: 12px;
  left: 50%;
  z-index: 50;
  display: grid;
  gap: 8px;
  width: max-content;
  max-width: calc(100% - 24px);
  transform: translateX(-50%);
  pointer-events: none;
}
.notices p {
  padding: 10px 20px;
  border: 1px solid var(--edge);
  border-radius: 4px;
  background: var(--iron-2);
  font-weight: 600;
  text-align: center;
  box-shadow: 0 10px 30px #000;
}
.notices .error { border-color: #e0323b; background: var(--blood-2); color: #fff6e6; }
</style>
