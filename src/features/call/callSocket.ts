import { io, type Socket } from "socket.io-client";
import { TOKEN_KEY } from "@/config";
import { store } from "@/redux/store";

let socket: Socket | null = null;
let socketUrl: string | null = null;
let users = 0;

/**
 * Shared, authenticated socket for calls. The backend puts each signed-in
 * socket in a private `user:<id>` room, so only our own call events arrive.
 * Call the returned release() when the component unmounts.
 */
export function acquireCallSocket(url: string): { socket: Socket; release: () => void } {
  if (!socket || socketUrl !== url) {
    socket?.disconnect();
    socketUrl = url;
    socket = io(url, {
      // websocket-only: the API runs as a multi-process cluster without sticky sessions.
      transports: ["websocket"],
      auth: (cb) => cb({ token: store.getState().auth?.token ?? localStorage.getItem(TOKEN_KEY) }),
    });
  }
  users += 1;
  const current = socket;
  return {
    socket: current,
    release: () => {
      users -= 1;
      if (users <= 0 && socket === current) {
        current.disconnect();
        socket = null;
        socketUrl = null;
        users = 0;
      }
    },
  };
}
