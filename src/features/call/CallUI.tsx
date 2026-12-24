import { useState } from "react";
import {
  Lock,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Phone,
  PhoneOff,
  SwitchCamera,
  Video,
  VideoOff,
  WifiOff,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getImageUrl } from "@/lib/getImageUrl";
import { attachStream, type CallParty, type CallType } from "./callClient";

/* ------------------------------------------------------------ primitives */

function initials(name = "") {
  return (
    name
      .split(" ")
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "?"
  );
}

function partyImage(party?: CallParty | null) {
  const img = party?.image;
  if (!img || img.includes("profile.png")) return undefined;
  return getImageUrl(img) || undefined;
}

const roleLabel = (role?: string) => (role === "ARTISAN" ? "Professional" : role === "USER" ? "Customer" : "");

/** Blurred portrait behind the call UI, with a brand-tinted gradient. */
function Backdrop({ party }: { party?: CallParty | null }) {
  const src = partyImage(party);
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {src ? (
        <img src={src} alt="" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-35 blur-3xl" />
      ) : null}
      <div className="absolute inset-0 bg-[radial-gradient(120%_80%_at_50%_0%,rgba(254,55,93,0.28),transparent_60%)]" />
      <div className="absolute inset-0 bg-linear-to-b from-slate-950/40 via-slate-950/75 to-slate-950" />
    </div>
  );
}

export function CallAvatar({
  party,
  size = 128,
  level = 0,
  ringing = false,
}: {
  party?: CallParty | null;
  size?: number;
  /** Remote speaking level 0..1 (drives the glow). */
  level?: number;
  ringing?: boolean;
}) {
  const src = partyImage(party);
  const glow = Math.min(1, level * 1.6);
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      {ringing ? (
        <>
          <span className="call-ring absolute inset-0 rounded-full bg-primary/40" />
          <span className="call-ring call-ring-delay absolute inset-0 rounded-full bg-primary/30" />
        </>
      ) : null}
      <span
        aria-hidden
        className="absolute inset-0 rounded-full bg-emerald-400/30 transition-transform duration-100 ease-out"
        style={{ transform: `scale(${1 + glow * 0.35})`, opacity: glow > 0.05 ? 1 : 0 }}
      />
      <span
        className="relative grid h-full w-full place-items-center overflow-hidden rounded-full bg-linear-to-br from-primary to-rose-700 font-display font-semibold text-white shadow-2xl ring-4 ring-white/15"
        style={{ fontSize: size * 0.34 }}
      >
        {src ? (
          <img src={src} alt="" className="h-full w-full object-cover" />
        ) : (
          initials(party?.name)
        )}
      </span>
    </div>
  );
}

function ControlButton({
  label,
  onClick,
  active,
  danger,
  large,
  children,
  disabled,
}: {
  label: string;
  onClick: () => void;
  /** "On" state for toggles (e.g. muted) - rendered as a light button. */
  active?: boolean;
  danger?: boolean;
  large?: boolean;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-1.5">
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={label}
        aria-pressed={active}
        title={label}
        className={cn(
          "grid place-items-center rounded-full transition-all duration-150 active:scale-95 disabled:opacity-40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70",
          large ? "h-16 w-16 sm:h-[72px] sm:w-[72px]" : "h-14 w-14",
          danger
            ? "bg-rose-500 text-white shadow-lg shadow-rose-500/30 hover:bg-rose-600"
            : active
              ? "bg-white text-slate-900 hover:bg-white/90"
              : "bg-white/12 text-white ring-1 ring-white/15 hover:bg-white/20",
        )}
      >
        {children}
      </button>
      <span className="hidden text-[11px] font-medium text-white/70 sm:block">{label}</span>
    </div>
  );
}

/* --------------------------------------------------------- incoming call */

export function IncomingCall({
  peer,
  type,
  context,
  onAccept,
  onDecline,
}: {
  peer: CallParty;
  type: CallType;
  context?: string | null;
  onAccept: (withVideo: boolean) => void;
  onDecline: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[1100] flex items-end justify-center bg-slate-950/40 backdrop-blur-sm sm:items-center sm:p-6">
      <div
        role="alertdialog"
        aria-label={`Incoming ${type === "VIDEO" ? "video" : "voice"} call from ${peer.name || "someone"}`}
        className="call-in relative isolate flex h-full w-full flex-col items-center justify-between overflow-hidden bg-slate-950 px-6 pb-12 pt-16 text-white sm:h-auto sm:max-w-sm sm:rounded-[28px] sm:pb-8 sm:pt-10 sm:shadow-2xl sm:ring-1 sm:ring-white/10"
      >
        <Backdrop party={peer} />

        <div className="relative flex flex-col items-center text-center">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/80 ring-1 ring-white/10">
            {type === "VIDEO" ? <Video className="h-3.5 w-3.5" /> : <Phone className="h-3.5 w-3.5" />}
            Incoming {type === "VIDEO" ? "video" : "voice"} call
          </p>
          <div className="mt-10 sm:mt-8">
            <CallAvatar party={peer} size={120} ringing />
          </div>
          <h2 className="mt-7 max-w-full truncate font-display text-3xl font-semibold tracking-tight">{peer.name || "Unknown"}</h2>
          <p className="mt-1 text-sm text-white/70">
            {[roleLabel(peer.role), "on Nutsumo"].filter(Boolean).join(" ")}
          </p>
          {context ? (
            <p className="mt-3 max-w-[260px] truncate rounded-full bg-white/10 px-3 py-1 text-xs text-white/80">{context}</p>
          ) : null}
        </div>

        <div className="relative mt-12 w-full sm:mt-10">
          <div className="flex items-start justify-around">
            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={onDecline}
                aria-label="Decline"
                className="grid h-[68px] w-[68px] place-items-center rounded-full bg-rose-500 text-white shadow-lg shadow-rose-500/30 transition-transform hover:bg-rose-600 active:scale-95 cursor-pointer"
              >
                <PhoneOff className="h-7 w-7" />
              </button>
              <span className="text-xs font-medium text-white/75">Decline</span>
            </div>
            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => onAccept(type === "VIDEO")}
                aria-label="Accept"
                className="grid h-[68px] w-[68px] place-items-center rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-500/30 transition-transform hover:bg-emerald-600 active:scale-95 cursor-pointer"
              >
                <span className="call-nudge">
                  {type === "VIDEO" ? <Video className="h-7 w-7" /> : <Phone className="h-7 w-7" />}
                </span>
              </button>
              <span className="text-xs font-medium text-white/75">Accept</span>
            </div>
          </div>
          {type === "VIDEO" ? (
            <button
              type="button"
              onClick={() => onAccept(false)}
              className="mx-auto mt-5 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-white/80 hover:bg-white/10 cursor-pointer"
            >
              <Phone className="h-3.5 w-3.5" /> Answer with voice only
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------- call screen */

export interface CallScreenProps {
  peer: CallParty;
  type: CallType;
  context?: string | null;
  statusText: string;
  /** Show the ringing pulse (calling / ringing). */
  ringing: boolean;
  reconnecting: boolean;
  ended: { title: string; detail?: string } | null;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  muted: boolean;
  cameraOff: boolean;
  remoteMedia: { audio: boolean; video: boolean };
  remoteLevel: number;
  canFlip: boolean;
  connected: boolean;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  onFlip: () => void;
  onHangup: () => void;
  onMinimize: () => void;
}

export function CallScreen(props: CallScreenProps) {
  const {
    peer,
    type,
    context,
    statusText,
    ringing,
    reconnecting,
    ended,
    localStream,
    remoteStream,
    muted,
    cameraOff,
    remoteMedia,
    remoteLevel,
    canFlip,
    connected,
  } = props;
  const [swapped, setSwapped] = useState(false);
  const isVideo = type === "VIDEO";
  const showRemoteVideo = isVideo && connected && remoteMedia.video && !!remoteStream && !ended;
  const showLocalVideo = isVideo && !cameraOff && !!localStream && !ended;
  const localIsBig = isVideo && !ended && (!connected || (swapped && showRemoteVideo));

  return (
    <div className="call-in fixed inset-0 z-[1100] isolate flex flex-col overflow-hidden bg-slate-950 text-white">
      <Backdrop party={peer} />

      {/* Big video layer */}
      {showRemoteVideo && !localIsBig ? (
        <video ref={attachStream(remoteStream)} autoPlay playsInline muted className="absolute inset-0 h-full w-full object-cover" />
      ) : null}
      {showLocalVideo && localIsBig ? (
        <video
          ref={attachStream(localStream)}
          autoPlay
          playsInline
          muted
          className="absolute inset-0 h-full w-full -scale-x-100 object-cover"
        />
      ) : null}
      {(showRemoteVideo || (showLocalVideo && localIsBig)) && (
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-linear-to-b from-black/55 via-transparent to-black/70" />
      )}

      {/* Top bar */}
      <div className="relative flex items-center justify-between gap-3 px-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6 sm:pt-5">
        <p className="inline-flex items-center gap-1.5 rounded-full bg-black/25 px-3 py-1.5 text-[11px] font-medium text-white/80 ring-1 ring-white/10 backdrop-blur-md">
          <Lock className="h-3 w-3" /> Encrypted Nutsumo call
        </p>
        {context ? (
          <p className="hidden max-w-[40%] truncate rounded-full bg-black/25 px-3 py-1.5 text-[11px] text-white/80 ring-1 ring-white/10 backdrop-blur-md sm:block">
            {context}
          </p>
        ) : null}
        <button
          type="button"
          onClick={props.onMinimize}
          aria-label="Minimise call"
          title="Minimise"
          className="grid h-10 w-10 place-items-center rounded-full bg-black/25 text-white ring-1 ring-white/10 backdrop-blur-md hover:bg-white/15 cursor-pointer"
        >
          <Minimize2 className="h-4.5 w-4.5" />
        </button>
      </div>

      {/* Centre: identity (audio, or video without remote picture) */}
      <div className="relative flex flex-1 flex-col items-center justify-center px-6 text-center">
        {!showRemoteVideo || localIsBig ? (
          <>
            {!(localIsBig && showLocalVideo) ? (
              <CallAvatar party={peer} size={140} level={connected ? remoteLevel : 0} ringing={ringing} />
            ) : null}
            <h2 className="mt-8 max-w-full truncate font-display text-3xl font-semibold tracking-tight drop-shadow sm:text-4xl">
              {peer.name || "Unknown"}
            </h2>
            <StatusLine text={ended ? ended.title : statusText} reconnecting={reconnecting} />
            {ended?.detail ? <p className="mt-1 text-sm text-white/60">{ended.detail}</p> : null}
            {connected && !ended && isVideo && !remoteMedia.video ? (
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs text-white/75">
                <VideoOff className="h-3.5 w-3.5" /> Camera is off
              </p>
            ) : null}
          </>
        ) : (
          <div className="absolute left-4 top-2 text-left sm:left-6">
            <p className="font-display text-xl font-semibold drop-shadow">{peer.name}</p>
            <StatusLine text={statusText} reconnecting={reconnecting} small />
          </div>
        )}
        {connected && !ended && !remoteMedia.audio ? (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs text-white/75">
            <MicOff className="h-3.5 w-3.5" /> {peer.name?.split(" ")[0] || "They"} muted
          </p>
        ) : null}
      </div>

      {/* Picture-in-picture */}
      {isVideo && connected && !ended && (localIsBig ? showRemoteVideo : showLocalVideo) ? (
        <button
          type="button"
          onClick={() => setSwapped((s) => !s)}
          title="Swap views"
          className="absolute bottom-32 right-4 z-10 aspect-[3/4] w-28 overflow-hidden rounded-2xl bg-slate-800 shadow-2xl ring-2 ring-white/20 transition-transform hover:scale-[1.03] sm:bottom-36 sm:right-6 sm:w-40 cursor-pointer"
        >
          <video
            ref={attachStream(localIsBig ? remoteStream : localStream)}
            autoPlay
            playsInline
            muted
            className={cn("h-full w-full object-cover", !localIsBig && "-scale-x-100")}
          />
        </button>
      ) : null}
      {isVideo && connected && !ended && !localIsBig && cameraOff ? (
        <div className="absolute bottom-32 right-4 z-10 grid aspect-[3/4] w-28 place-items-center rounded-2xl bg-slate-800/90 text-white/60 ring-2 ring-white/15 sm:bottom-36 sm:right-6 sm:w-40">
          <VideoOff className="h-6 w-6" />
        </div>
      ) : null}

      {/* Controls */}
      <div className="relative flex justify-center px-4 pb-[max(1.75rem,env(safe-area-inset-bottom))] sm:pb-10">
        <div className="flex items-end gap-3 rounded-[32px] bg-black/30 px-4 py-3 ring-1 ring-white/10 backdrop-blur-xl sm:gap-5 sm:px-6 sm:py-4">
          <ControlButton label={muted ? "Unmute" : "Mute"} onClick={props.onToggleMute} active={muted} disabled={!!ended}>
            {muted ? <MicOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
          </ControlButton>
          {isVideo ? (
            <ControlButton
              label={cameraOff ? "Camera on" : "Camera off"}
              onClick={props.onToggleCamera}
              active={cameraOff}
              disabled={!!ended}
            >
              {cameraOff ? <VideoOff className="h-6 w-6" /> : <Video className="h-6 w-6" />}
            </ControlButton>
          ) : null}
          {isVideo && canFlip ? (
            <ControlButton label="Flip" onClick={props.onFlip} disabled={!!ended || cameraOff}>
              <SwitchCamera className="h-6 w-6" />
            </ControlButton>
          ) : null}
          <ControlButton label="End" onClick={props.onHangup} danger large disabled={!!ended}>
            <PhoneOff className="h-7 w-7" />
          </ControlButton>
        </div>
      </div>
    </div>
  );
}

function StatusLine({ text, reconnecting, small }: { text: string; reconnecting: boolean; small?: boolean }) {
  return (
    <p
      aria-live="polite"
      className={cn(
        "mt-2 inline-flex items-center gap-1.5 tabular-nums",
        small ? "text-xs" : "text-base",
        reconnecting ? "text-amber-300" : "text-white/75",
      )}
    >
      {reconnecting ? <WifiOff className="h-4 w-4" /> : null}
      {text}
    </p>
  );
}

/* ------------------------------------------------------- minimised pill */

export function CallPill({
  peer,
  statusText,
  reconnecting,
  muted,
  remoteLevel,
  onExpand,
  onToggleMute,
  onHangup,
}: {
  peer: CallParty;
  statusText: string;
  reconnecting: boolean;
  muted: boolean;
  remoteLevel: number;
  onExpand: () => void;
  onToggleMute: () => void;
  onHangup: () => void;
}) {
  return (
    <div className="call-in fixed bottom-5 right-5 z-[1100] flex items-center gap-3 rounded-full bg-slate-950/95 py-2 pl-2 pr-2.5 text-white shadow-2xl ring-1 ring-white/10 backdrop-blur-xl">
      <button type="button" onClick={onExpand} className="flex items-center gap-3 text-left cursor-pointer" aria-label="Open call">
        <CallAvatar party={peer} size={40} level={remoteLevel} />
        <span className="min-w-0">
          <span className="block max-w-[140px] truncate text-sm font-semibold">{peer.name || "Call"}</span>
          <span className={cn("block text-xs tabular-nums", reconnecting ? "text-amber-300" : "text-emerald-300")}>{statusText}</span>
        </span>
      </button>
      <button
        type="button"
        onClick={onToggleMute}
        aria-label={muted ? "Unmute" : "Mute"}
        className={cn(
          "grid h-9 w-9 place-items-center rounded-full cursor-pointer",
          muted ? "bg-white text-slate-900" : "bg-white/12 hover:bg-white/20",
        )}
      >
        {muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
      </button>
      <button type="button" onClick={onExpand} aria-label="Expand" className="grid h-9 w-9 place-items-center rounded-full bg-white/12 hover:bg-white/20 cursor-pointer">
        <Maximize2 className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={onHangup}
        aria-label="End call"
        className="grid h-9 w-9 place-items-center rounded-full bg-rose-500 hover:bg-rose-600 cursor-pointer"
      >
        <PhoneOff className="h-4 w-4" />
      </button>
    </div>
  );
}
