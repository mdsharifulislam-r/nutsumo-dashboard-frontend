import type { Socket } from "socket.io-client";

/** Event names; must match the backend's CALL_EVENTS (call.constants.ts). */
export const CALL_EVENTS = {
  START: "call:start",
  ACCEPT: "call:accept",
  DECLINE: "call:decline",
  END: "call:end",
  SIGNAL: "call:signal",
  HEARTBEAT: "call:heartbeat",
  INCOMING: "call:incoming",
  ACCEPTED: "call:accepted",
  ENDED: "call:ended",
} as const;

export type CallType = "AUDIO" | "VIDEO";

export interface CallParty {
  _id: string;
  name?: string;
  image?: string;
  role?: string;
}

export interface CallView {
  _id: string;
  type: CallType;
  status: string;
  caller: CallParty;
  callee: CallParty;
  conversation?: string | null;
  booking?: { _id: string; bookingNumber?: string } | null;
  /** Job title, when the call is about a booking. */
  context?: string | null;
  answeredAt?: string | null;
  createdAt?: string;
}

export interface CallEndedEvent {
  callId: string;
  status: string;
  reason: string;
  duration: number;
  endedBy: string | null;
}

export type SignalData =
  | { type: "offer" | "answer"; sdp: string }
  | { type: "candidate"; candidate: RTCIceCandidateInit }
  | { type: "media"; audio: boolean; video: boolean };

export interface AckResponse<T> {
  ok: boolean;
  data?: T;
  message?: string;
  code?: string;
}

export interface CallSession {
  call: CallView;
  iceServers: RTCIceServer[];
}

/** Emit with an acknowledgement and a timeout; never rejects. */
export function emitWithAck<T>(socket: Socket, event: string, payload: unknown, ms = 10_000) {
  return new Promise<AckResponse<T>>((resolve) => {
    socket.timeout(ms).emit(event, payload, (err: Error | null, res: AckResponse<T>) => {
      if (err) resolve({ ok: false, message: "The server didn't respond. Check your connection." });
      else resolve(res ?? { ok: false });
    });
  });
}

/* --------------------------------------------- start a call from anywhere */

export interface StartCallRequest {
  calleeId: string;
  type: CallType;
  /** Shown immediately while the call connects. */
  name?: string;
  image?: string;
  role?: string;
  conversationId?: string;
  bookingId?: string;
}

const START_EVENT = "nutsumo:start-call";

/** Ask the global CallManager (mounted in DashboardLayout) to place a call. */
export function requestCall(request: StartCallRequest) {
  window.dispatchEvent(new CustomEvent<StartCallRequest>(START_EVENT, { detail: request }));
}

export function onCallRequest(handler: (request: StartCallRequest) => void) {
  const listener = (event: Event) => handler((event as CustomEvent<StartCallRequest>).detail);
  window.addEventListener(START_EVENT, listener);
  return () => window.removeEventListener(START_EVENT, listener);
}

export function formatCallDuration(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/** Human message for a getUserMedia failure. */
export function mediaErrorMessage(error: unknown, video: boolean) {
  const name = (error as { name?: string })?.name;
  if (name === "NotAllowedError" || name === "SecurityError") {
    return `Allow ${video ? "camera and microphone" : "microphone"} access in your browser to make calls.`;
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") {
    return video ? "No camera or microphone was found on this device." : "No microphone was found on this device.";
  }
  if (name === "NotReadableError") {
    return "Your microphone or camera is being used by another app.";
  }
  return "Couldn't access your microphone. Please try again.";
}

/** Attaches a MediaStream to a <video>/<audio>; survives remounts. */
export function attachStream(stream: MediaStream | null) {
  return (el: HTMLMediaElement | null) => {
    if (el && el.srcObject !== stream) {
      el.srcObject = stream;
      if (stream) void el.play().catch(() => undefined);
    }
  };
}
