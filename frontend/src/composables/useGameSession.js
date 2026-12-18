import { ref, computed } from 'vue';
import { STORAGE_KEYS } from './useCardAttributes.js';

// sessionStorage: survives a refresh, but each tab is its own player.
const store = window.sessionStorage;

export function useGameSession({ emit, on }) {
  const roomState = ref(null);
  const errorMsg = ref('');
  const reactions = ref([]);
  const initialRoomId = ref(
    (new URLSearchParams(window.location.search).get('room') || '').trim().toUpperCase()
  );
  const selfId = computed(() => roomState.value?.selfId ?? '');

  let errorTimer = null;
  let reactionSeq = 0;

  const setError = (message) => {
    errorMsg.value = message;
    clearTimeout(errorTimer);
    errorTimer = setTimeout(() => (errorMsg.value = ''), 5000);
  };

  const syncUrl = (roomId) => {
    const { pathname } = window.location;
    window.history.replaceState(null, '', roomId ? `${pathname}?room=${roomId}` : pathname);
  };

  const clearSession = () => {
    roomState.value = null;
    reactions.value = [];
    initialRoomId.value = '';
    store.removeItem(STORAGE_KEYS.playerToken);
    store.removeItem(STORAGE_KEYS.roomId);
    syncUrl(null);
  };

  on('connect', () => {
    const roomId = store.getItem(STORAGE_KEYS.roomId);
    const playerToken = store.getItem(STORAGE_KEYS.playerToken);
    if (!roomId || !playerToken) return;
    // Following an invite to another room wins over the old session.
    if (!roomState.value && initialRoomId.value && initialRoomId.value !== roomId) return;
    emit('rejoinRoom', { roomId, playerToken });
  });

  on('sessionInfo', ({ roomId, playerToken }) => {
    store.setItem(STORAGE_KEYS.roomId, roomId);
    store.setItem(STORAGE_KEYS.playerToken, playerToken);
    syncUrl(roomId);
  });

  on('roomUpdated', (state) => {
    roomState.value = state;
  });

  on('rejoinFailed', () => {
    const wasPlaying = !!roomState.value;
    const invitedTo = initialRoomId.value;
    clearSession();
    initialRoomId.value = invitedTo;
    if (wasPlaying) setError('That show is over. Start a new one.');
  });

  on('sessionReplaced', () => {
    clearSession();
    setError('This game was opened in another tab.');
  });

  on('errorMsg', ({ message }) => setError(message));

  on('reactionReceived', (reaction) => {
    const entry = { ...reaction, key: ++reactionSeq };
    reactions.value.push(entry);
    setTimeout(() => {
      reactions.value = reactions.value.filter((r) => r.key !== entry.key);
    }, 2400);
  });

  const leaveRoom = () => {
    emit('leaveRoom');
    clearSession();
  };

  return { selfId, initialRoomId, roomState, errorMsg, reactions, leaveRoom };
}
