import { API_URL } from "./api";
import { mock, USE_MOCK, copilotMock } from "./mock";
import type { SocketEvent } from "./types";
export function connectSocket(onEvent: (event: SocketEvent) => void, simulation = true) {
  if (USE_MOCK) {
    const unsubscribe = copilotMock.subscribe((action) =>
      onEvent({ type: "copilot.action", action }),
    );
    if (!simulation) return unsubscribe;
    const timer = setInterval(() => {
      void mock.incoming().then((e) => {
        if (e) onEvent(e);
      });
    }, 20000);
    return () => {
      clearInterval(timer);
      unsubscribe();
    };
  }
  let socket: WebSocket;
  let stopped = false;
  let tries = 0;
  let timer: ReturnType<typeof setTimeout>;
  const connect = () => {
    const url = new URL(`${API_URL}/api/ws`, window.location.origin);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    socket = new WebSocket(url);
    socket.onopen = () => {
      tries = 0;
    };
    socket.onmessage = (e) => {
      try {
        onEvent(JSON.parse(e.data) as SocketEvent);
      } catch {
        /* Ignore malformed packets. */
      }
    };
    socket.onclose = () => {
      if (!stopped) timer = setTimeout(connect, Math.min(30000, 1000 * 2 ** tries++));
    };
    socket.onerror = () => socket.close();
  };
  connect();
  return () => {
    stopped = true;
    clearTimeout(timer);
    socket.close();
  };
}
