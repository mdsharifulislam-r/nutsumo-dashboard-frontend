import { useCallback, useEffect, useRef, useState } from "react";
import type { Socket } from "socket.io-client";
import { toast } from "sonner";
import { acquireCallSocket } from "./callSocket";
import {
  CALL_EVENTS,
  emitWithAck,
  formatCallDuration,
  mediaErrorMessage,
  onCallRequest,
  type CallEndedEvent,
  type CallParty,
  type CallSession,
  type CallType,
  type CallView,
  type SignalData,
  type StartCallRequest,
  attachStream,
} from "./callClient";
import { playHangupTone, unlockCallAudio, useAudioLevel, useCallTone } from "./callAudio";
import { CallPill, CallScreen, IncomingCall } from "./CallUI";

type Phase = "idle" | "incoming" | "outgoing" | "connecting" | "active" | "ended";

const HEARTBEAT_MS = 15_000;
const ENDED_SCREEN_MS = 1_800;
const RECONNECT_GIVE_UP_MS = 20_000;
const FALLBACK_ICE: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }];

function endedCopy(reason: string, iAmCaller: boolean, duration: number) {
  const d = duration > 0 ? formatCallDuration(duration) : undefined;
  switch (reason) {
    case "NO_ANSWER":
      return iAmCaller ? { title: "No answer", detail: "They didn't pick up. Try again later." } : { title: "Missed call" };
    case "DECLINED":
      return iAmCaller ? { title: "Call declined" } : { title: "Declined" };
    case "CANCELLED":
      return iAmCaller ? { title: "Call cancelled" } : { title: "Missed call" };
    case "DISCONNECTED":
      return { title: "Connection lost", detail: d };
    case "BUSY":
      return { title: "On another call", detail: "They're busy right now. Try again soon." };
    case "FAILED":
      return { title: "Couldn't connect", detail: "Check your internet connection and try again." };
    default:
      return { title: "Call ended", detail: d };
  }
}

/**
 * In-app calling (WebRTC) for staff, ported from the website's CallManager.
 * Mounted once in DashboardLayout, so a call keeps going while staff move
 * between pages. Start a call from anywhere with requestCall() (./callClient).
 * The person called sees "Nutsumo Support", not the staff member's name.
 *
 * Signalling runs over the shared Socket.IO connection; media flows
 * peer-to-peer (or through TURN), encrypted with DTLS-SRTP.
 */
export function CallManager({ socketUrl }: { socketUrl: string }) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [call, setCall] = useState<CallView | null>(null);
  const [peer, setPeer] = useState<CallParty | null>(null);
  const [callType, setCallType] = useState<CallType>("AUDIO");
  const [statusText, setStatusText] = useState("");
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [remoteMedia, setRemoteMedia] = useState({ audio: true, video: true });
  const [reconnecting, setReconnecting] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [canFlip, setCanFlip] = useState(false);
  const [ended, setEnded] = useState<{ title: string; detail?: string } | null>(null);
  const [answeredAt, setAnsweredAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const socketRef = useRef<Socket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localRef = useRef<MediaStream | null>(null);
  const callRef = useRef<CallView | null>(null);
  const phaseRef = useRef<Phase>("idle");
  /** Read the phase fresh (it changes while awaiting media or the server). */
  const currentPhase = () => phaseRef.current as Phase;
  const iAmCallerRef = useRef(false);
  const iceServersRef = useRef<RTCIceServer[]>(FALLBACK_ICE);
  const pendingCandidates = useRef<RTCIceCandidateInit[]>([]);
  const facingRef = useRef<"user" | "environment">("user");
  const failTimer = useRef<number | null>(null);
  const endedTimer = useRef<number | null>(null);
  const answeredAtRef = useRef<number | null>(null);

  const setPhaseBoth = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  }, []);
  const setCallBoth = useCallback((c: CallView | null) => {
    callRef.current = c;
    setCall(c);
  }, []);

  const remoteLevel = useAudioLevel(remoteStream, phase === "active");
  useCallTone(phase === "incoming" ? "incoming" : phase === "outgoing" && call ? "outgoing" : null);

  /* ------------------------------------------------------------ cleanup */

  const teardown = useCallback(() => {
    if (failTimer.current) window.clearTimeout(failTimer.current);
    failTimer.current = null;
    pcRef.current?.getSenders().forEach((s) => s.track?.stop());
    pcRef.current?.close();
    pcRef.current = null;
    localRef.current?.getTracks().forEach((t) => t.stop());
    localRef.current = null;
    pendingCandidates.current = [];
    setLocalStream(null);
    setRemoteStream(null);
    setReconnecting(false);
  }, []);

  const resetToIdle = useCallback(() => {
    teardown();
    setCallBoth(null);
    setPeer(null);
    setEnded(null);
    setMuted(false);
    setCameraOff(false);
    setMinimized(false);
    setAnsweredAt(null);
    answeredAtRef.current = null;
    setRemoteMedia({ audio: true, video: true });
    setPhaseBoth("idle");
  }, [setCallBoth, setPhaseBoth, teardown]);

  /** Show the ended screen briefly, then close. */
  const showEnded = useCallback(
    (reason: string, duration = 0) => {
      const wasRinging = phaseRef.current === "incoming";
      teardown();
      if (wasRinging) {
        // Incoming call that stopped ringing: no ended screen, just a toast for missed calls.
        if (reason === "CANCELLED" || reason === "NO_ANSWER") {
          toast(`Missed call from ${callRef.current?.caller.name || "someone"}`);
        }
        resetToIdle();
        return;
      }
      playHangupTone();
      setEnded(endedCopy(reason, iAmCallerRef.current, duration));
      setMinimized(false);
      setPhaseBoth("ended");
      if (endedTimer.current) window.clearTimeout(endedTimer.current);
      endedTimer.current = window.setTimeout(resetToIdle, ENDED_SCREEN_MS);
    },
    [resetToIdle, setPhaseBoth, teardown],
  );

  /* ------------------------------------------------------------- WebRTC */

  const sendSignal = useCallback((data: SignalData) => {
    const c = callRef.current;
    if (c) socketRef.current?.emit(CALL_EVENTS.SIGNAL, { callId: c._id, data });
  }, []);

  const hangup = useCallback(() => {
    const c = callRef.current;
    const socket = socketRef.current;
    if (c && socket) void emitWithAck(socket, CALL_EVENTS.END, { callId: c._id }, 5000);
    const started = answeredAtRef.current;
    const duration = started ? (Date.now() - started) / 1000 : 0;
    showEnded(phaseRef.current === "outgoing" ? "CANCELLED" : "HANGUP", duration);
  }, [showEnded]);

  const makeOffer = useCallback(
    async (iceRestart = false) => {
      const pc = pcRef.current;
      if (!pc) return;
      const offer = await pc.createOffer({ iceRestart });
      await pc.setLocalDescription(offer);
      sendSignal({ type: "offer", sdp: offer.sdp || "" });
    },
    [sendSignal],
  );

  const createPeer = useCallback(() => {
    const pc = new RTCPeerConnection({ iceServers: iceServersRef.current, iceCandidatePoolSize: 4 });
    pcRef.current = pc;
    localRef.current?.getTracks().forEach((track) => pc.addTrack(track, localRef.current!));

    pc.onicecandidate = (e) => {
      if (e.candidate) sendSignal({ type: "candidate", candidate: e.candidate.toJSON() });
    };
    pc.ontrack = (e) => {
      const stream = e.streams[0] ?? new MediaStream([e.track]);
      setRemoteStream(stream);
    };
    pc.onconnectionstatechange = () => {
      const state = pc.connectionState;
      if (state === "connected") {
        if (failTimer.current) window.clearTimeout(failTimer.current);
        failTimer.current = null;
        setReconnecting(false);
        if (!answeredAtRef.current) {
          answeredAtRef.current = Date.now();
          setAnsweredAt(answeredAtRef.current);
        }
        setPhaseBoth("active");
      } else if (state === "disconnected" || state === "failed") {
        if (phaseRef.current !== "active") return;
        setReconnecting(true);
        // Network change (e.g. Wi-Fi to mobile data): the caller restarts ICE.
        if (state === "failed" && iAmCallerRef.current) void makeOffer(true).catch(() => undefined);
        if (!failTimer.current) {
          failTimer.current = window.setTimeout(() => {
            toast.error("The call was disconnected.");
            hangup();
          }, RECONNECT_GIVE_UP_MS);
        }
      }
    };
    return pc;
  }, [hangup, makeOffer, sendSignal, setPhaseBoth]);

  const flushCandidates = useCallback(async () => {
    const pc = pcRef.current;
    if (!pc?.remoteDescription) return;
    for (const c of pendingCandidates.current.splice(0)) {
      await pc.addIceCandidate(c).catch(() => undefined);
    }
  }, []);

  const getMedia = useCallback(async (video: boolean) => {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw Object.assign(new Error("insecure"), { name: "SecurityError" });
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: video ? { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } } : false,
    });
    localRef.current = stream;
    setLocalStream(stream);
    facingRef.current = "user";
    if (video) {
      const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
      setCanFlip(devices.filter((d) => d.kind === "videoinput").length > 1);
    }
    return stream;
  }, []);

  /* ------------------------------------------------------ user actions */

  const startCall = useCallback(
    async (req: StartCallRequest) => {
      const socket = socketRef.current;
      if (!socket) return;
      if (phaseRef.current !== "idle") {
        toast.error("You're already on a call.");
        return;
      }
      unlockCallAudio();
      iAmCallerRef.current = true;
      setCallType(req.type);
      setPeer({ _id: req.calleeId, name: req.name, image: req.image, role: req.role });
      setRemoteMedia({ audio: true, video: req.type === "VIDEO" });
      setStatusText("Calling…");
      setPhaseBoth("outgoing");

      try {
        await getMedia(req.type === "VIDEO");
      } catch (error) {
        toast.error(mediaErrorMessage(error, req.type === "VIDEO"));
        resetToIdle();
        return;
      }
      if (currentPhase() !== "outgoing") return; // cancelled meanwhile

      const res = await emitWithAck<CallSession>(socket, CALL_EVENTS.START, {
        calleeId: req.calleeId,
        type: req.type,
        conversationId: req.conversationId,
        bookingId: req.bookingId,
      });
      if (currentPhase() !== "outgoing") {
        if (res.ok && res.data) void emitWithAck(socket, CALL_EVENTS.END, { callId: res.data.call._id });
        return;
      }
      if (!res.ok || !res.data) {
        if (res.code === "BUSY") showEnded("BUSY");
        else {
          toast.error(res.message || "Couldn't start the call.");
          resetToIdle();
        }
        return;
      }
      iceServersRef.current = res.data.iceServers?.length ? res.data.iceServers : FALLBACK_ICE;
      setCallBoth(res.data.call);
      setPeer(res.data.call.callee);
      setStatusText("Ringing…");
    },
    [getMedia, resetToIdle, setCallBoth, setPhaseBoth, showEnded],
  );

  const accept = useCallback(
    async (withVideo: boolean) => {
      const socket = socketRef.current;
      const c = callRef.current;
      if (!socket || !c) return;
      unlockCallAudio();
      setPhaseBoth("connecting");
      setStatusText("Connecting…");
      setCallType(c.type);
      try {
        await getMedia(withVideo && c.type === "VIDEO");
        if (c.type === "VIDEO" && !withVideo) setCameraOff(true);
      } catch (error) {
        toast.error(mediaErrorMessage(error, withVideo));
        void emitWithAck(socket, CALL_EVENTS.DECLINE, { callId: c._id });
        resetToIdle();
        return;
      }
      const res = await emitWithAck<CallSession>(socket, CALL_EVENTS.ACCEPT, { callId: c._id });
      if (!res.ok || !res.data) {
        toast.error(res.message || "This call is no longer available.");
        resetToIdle();
        return;
      }
      iceServersRef.current = res.data.iceServers?.length ? res.data.iceServers : FALLBACK_ICE;
      createPeer();
      if (c.type === "VIDEO" && !withVideo) sendSignal({ type: "media", audio: true, video: false });
      // The caller now sends the offer.
    },
    [createPeer, getMedia, resetToIdle, sendSignal, setPhaseBoth],
  );

  const decline = useCallback(() => {
    const c = callRef.current;
    if (c && socketRef.current) void emitWithAck(socketRef.current, CALL_EVENTS.DECLINE, { callId: c._id });
    resetToIdle();
  }, [resetToIdle]);

  const toggleMute = useCallback(() => {
    const next = !muted;
    localRef.current?.getAudioTracks().forEach((t) => (t.enabled = !next));
    setMuted(next);
    sendSignal({ type: "media", audio: !next, video: !cameraOff });
  }, [cameraOff, muted, sendSignal]);

  const toggleCamera = useCallback(async () => {
    const next = !cameraOff;
    const stream = localRef.current;
    if (!stream) return;
    if (!next && stream.getVideoTracks().length === 0) {
      // Answered with voice only: add the camera now.
      try {
        const cam = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facingRef.current } });
        const track = cam.getVideoTracks()[0];
        stream.addTrack(track);
        const pc = pcRef.current;
        if (pc) {
          const transceiver = pc
            .getTransceivers()
            .find((t) => t.receiver.track.kind === "video" && !t.sender.track);
          if (transceiver) {
            await transceiver.sender.replaceTrack(track);
            transceiver.direction = "sendrecv";
          } else {
            pc.addTrack(track, stream);
          }
          await makeOffer();
        }
        setLocalStream(new MediaStream(stream.getTracks()));
      } catch (error) {
        toast.error(mediaErrorMessage(error, true));
        return;
      }
    } else {
      stream.getVideoTracks().forEach((t) => (t.enabled = !next));
    }
    setCameraOff(next);
    sendSignal({ type: "media", audio: !muted, video: !next });
  }, [cameraOff, makeOffer, muted, sendSignal]);

  const flipCamera = useCallback(async () => {
    const stream = localRef.current;
    if (!stream) return;
    const facing = facingRef.current === "user" ? "environment" : "user";
    try {
      const cam = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { exact: facing } } });
      const track = cam.getVideoTracks()[0];
      const old = stream.getVideoTracks()[0];
      const sender = pcRef.current?.getSenders().find((s) => s.track?.kind === "video");
      await sender?.replaceTrack(track);
      if (old) {
        stream.removeTrack(old);
        old.stop();
      }
      stream.addTrack(track);
      facingRef.current = facing;
      setLocalStream(new MediaStream(stream.getTracks()));
    } catch {
      toast.error("Couldn't switch camera.");
    }
  }, []);

  /* ------------------------------------------------- socket + listeners */

  // Latest callbacks for the socket listeners, so the subscription (and the
  // shared socket) is never torn down mid-call.
  const handlers = useRef({ createPeer, flushCandidates, makeOffer, resetToIdle, sendSignal, setCallBoth, setPhaseBoth, showEnded });
  useEffect(() => {
    handlers.current = { createPeer, flushCandidates, makeOffer, resetToIdle, sendSignal, setCallBoth, setPhaseBoth, showEnded };
  });

  useEffect(() => {
    const h = () => handlers.current;
    const { socket, release } = acquireCallSocket(socketUrl);
    socketRef.current = socket;

    const onIncoming = (incoming: CallView) => {
      if (phaseRef.current !== "idle") return; // server marks us busy; ignore stray events
      iAmCallerRef.current = false;
      h().setCallBoth(incoming);
      setPeer(incoming.caller);
      setCallType(incoming.type);
      setRemoteMedia({ audio: true, video: incoming.type === "VIDEO" });
      h().setPhaseBoth("incoming");
      if (document.hidden && "Notification" in window && Notification.permission === "granted") {
        try {
          const n = new Notification(`${incoming.caller.name || "Someone"} is calling`, {
            body: `Incoming ${incoming.type === "VIDEO" ? "video" : "voice"} call on Nutsumo`,
            tag: `call-${incoming._id}`,
          });
          n.onclick = () => window.focus();
        } catch {
          // Notifications unavailable
        }
      }
    };

    const onAccepted = async ({ callId, socketId }: { callId: string; socketId: string }) => {
      const c = callRef.current;
      if (!c || c._id !== callId) return;
      if (!iAmCallerRef.current) {
        // Answered on another tab or device: stop ringing here.
        if (socketId !== socket.id && phaseRef.current === "incoming") h().resetToIdle();
        return;
      }
      h().setPhaseBoth("connecting");
      setStatusText("Connecting…");
      h().createPeer();
      await h().makeOffer().catch(() => h().showEnded("FAILED"));
    };

    const onSignal = async ({ callId, data }: { callId: string; data: SignalData }) => {
      const c = callRef.current;
      if (!c || c._id !== callId) return;
      const pc = pcRef.current;
      if (data.type === "media") {
        setRemoteMedia({ audio: data.audio, video: data.video });
        return;
      }
      if (!pc) {
        if (data.type === "candidate") pendingCandidates.current.push(data.candidate);
        return;
      }
      try {
        if (data.type === "offer") {
          await pc.setRemoteDescription({ type: "offer", sdp: data.sdp });
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          h().sendSignal({ type: "answer", sdp: answer.sdp || "" });
          await h().flushCandidates();
        } else if (data.type === "answer") {
          await pc.setRemoteDescription({ type: "answer", sdp: data.sdp });
          await h().flushCandidates();
        } else if (data.type === "candidate") {
          if (pc.remoteDescription) await pc.addIceCandidate(data.candidate).catch(() => undefined);
          else pendingCandidates.current.push(data.candidate);
        }
      } catch {
        // A late or duplicate message; the connection-state handler covers real failures.
      }
    };

    const onEnded = (e: CallEndedEvent) => {
      const c = callRef.current;
      if (!c || c._id !== e.callId) return;
      if (phaseRef.current === "ended" || phaseRef.current === "idle") return;
      h().showEnded(e.reason, e.duration);
    };

    socket.on(CALL_EVENTS.INCOMING, onIncoming);
    socket.on(CALL_EVENTS.ACCEPTED, onAccepted);
    socket.on(CALL_EVENTS.SIGNAL, onSignal);
    socket.on(CALL_EVENTS.ENDED, onEnded);
    return () => {
      socket.off(CALL_EVENTS.INCOMING, onIncoming);
      socket.off(CALL_EVENTS.ACCEPTED, onAccepted);
      socket.off(CALL_EVENTS.SIGNAL, onSignal);
      socket.off(CALL_EVENTS.ENDED, onEnded);
      socketRef.current = null;
      release();
    };
  }, [socketUrl]);

  // Calls started from buttons elsewhere on the page.
  useEffect(() => onCallRequest((req) => void startCall(req)), [startCall]);

  // Heartbeat keeps the server from treating the call as dead.
  useEffect(() => {
    if (!call || (phase !== "outgoing" && phase !== "connecting" && phase !== "active")) return;
    const id = window.setInterval(() => {
      socketRef.current?.emit(CALL_EVENTS.HEARTBEAT, { callId: call._id });
    }, HEARTBEAT_MS);
    return () => window.clearInterval(id);
  }, [call, phase]);

  // Call timer.
  useEffect(() => {
    if (phase !== "active") return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  // Tab title shows the call state.
  useEffect(() => {
    if (phase === "idle") return;
    const original = document.title;
    const name = peer?.name || "Call";
    let flip = false;
    const id = window.setInterval(() => {
      flip = !flip;
      if (phaseRef.current === "incoming") document.title = flip ? `📞 ${name} is calling…` : original;
    }, 1000);
    return () => {
      window.clearInterval(id);
      document.title = original;
    };
  }, [phase, peer?.name]);

  // Warn before closing the tab mid-call; end the call on unload.
  useEffect(() => {
    if (phase !== "active" && phase !== "connecting" && phase !== "outgoing") return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    const onPageHide = () => {
      const c = callRef.current;
      if (c) socketRef.current?.emit(CALL_EVENTS.END, { callId: c._id });
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [phase]);

  useEffect(
    () => () => {
      if (endedTimer.current) window.clearTimeout(endedTimer.current);
    },
    [],
  );

  /* -------------------------------------------------------------- render */

  if (phase === "idle" || !peer) return null;

  const elapsed = answeredAt ? (now - answeredAt) / 1000 : 0;
  const liveStatus =
    phase === "active" ? (reconnecting ? "Reconnecting…" : formatCallDuration(elapsed)) : statusText;

  return (
    <>
      {/* Remote audio always plays from here, whatever view is shown. */}
      <audio ref={attachStream(remoteStream)} autoPlay playsInline className="hidden" />

      {phase === "incoming" && call ? (
        <IncomingCall peer={peer} type={call.type} context={call.context} onAccept={accept} onDecline={decline} />
      ) : minimized && phase !== "ended" ? (
        <CallPill
          peer={peer}
          statusText={liveStatus}
          reconnecting={reconnecting}
          muted={muted}
          remoteLevel={remoteLevel}
          onExpand={() => setMinimized(false)}
          onToggleMute={toggleMute}
          onHangup={hangup}
        />
      ) : (
        <CallScreen
          peer={peer}
          type={callType}
          context={call?.context}
          statusText={liveStatus}
          ringing={phase === "outgoing"}
          reconnecting={reconnecting}
          ended={phase === "ended" ? ended : null}
          localStream={localStream}
          remoteStream={remoteStream}
          muted={muted}
          cameraOff={cameraOff}
          remoteMedia={remoteMedia}
          remoteLevel={remoteLevel}
          canFlip={canFlip}
          connected={phase === "active"}
          onToggleMute={toggleMute}
          onToggleCamera={() => void toggleCamera()}
          onFlip={() => void flipCamera()}
          onHangup={hangup}
          onMinimize={() => setMinimized(true)}
        />
      )}
    </>
  );
}
