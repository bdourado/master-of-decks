import { ref, shallowRef, onMounted, onUnmounted } from 'vue';
import { io } from 'socket.io-client';

const isLocal = (hostname) => ['localhost', '127.0.0.1'].includes(hostname);

function getSocketUrl() {
  const { protocol, hostname, origin } = window.location;
  const configured = import.meta.env.VITE_SOCKET_URL;
  if (configured) {
    const url = new URL(configured);
    // "localhost" only exists on the dev machine: friends on the network must reach its address.
    if (isLocal(url.hostname) && !isLocal(hostname)) url.hostname = hostname;
    return url.origin;
  }
  return import.meta.env.DEV ? `${protocol}//${hostname}:3000` : origin;
}

export function useSocket() {
  // shallowRef: a deep proxy would break the internals of the socket instance.
  const socket = shallowRef(null);
  const isConnected = ref(false);
  const pending = [];

  const connect = () => {
    if (socket.value) {
      if (!socket.value.active) socket.value.connect();
      return;
    }
    socket.value = io(getSocketUrl(), { transports: ['websocket', 'polling'] });
    socket.value.on('connect', () => {
      isConnected.value = true;
      pending.splice(0).forEach((cb) => cb());
    });
    socket.value.on('disconnect', () => {
      isConnected.value = false;
    });
  };

  /** Sends right away, or as soon as the connection is up. */
  const emit = (event, data) => {
    connect();
    if (socket.value.connected) socket.value.emit(event, data);
    else pending.push(() => socket.value.emit(event, data));
  };

  const on = (event, callback) => {
    onMounted(() => {
      connect();
      socket.value.on(event, callback);
    });
    onUnmounted(() => socket.value?.off(event, callback));
  };

  onMounted(connect);
  onUnmounted(() => socket.value?.disconnect());

  return { isConnected, emit, on };
}
