import { ref, watch, onUnmounted } from 'vue';

/** Counts down from the remaining time sent by the server with each room update. */
export function useTurnTimer(getRoomState) {
  const secondsLeft = ref(null);
  const fraction = ref(0);
  let deadline = null;
  let limit = 1;

  const tick = () => {
    if (!deadline) return;
    const remaining = Math.max(0, deadline - Date.now());
    secondsLeft.value = Math.ceil(remaining / 1000);
    fraction.value = remaining / limit;
  };

  watch(
    getRoomState,
    (state) => {
      if (state?.turnRemainingMs == null) {
        deadline = null;
        secondsLeft.value = null;
        return;
      }
      deadline = Date.now() + state.turnRemainingMs;
      limit = state.turnLimitMs || 1;
      tick();
    },
    { immediate: true }
  );

  const interval = setInterval(tick, 200);
  onUnmounted(() => clearInterval(interval));

  return { secondsLeft, fraction };
}
