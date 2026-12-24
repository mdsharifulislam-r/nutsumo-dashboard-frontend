import { useEffect, useState } from "react";

let sharedContext: AudioContext | null = null;

function audioContext() {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedContext || sharedContext.state === "closed") sharedContext = new Ctor();
  if (sharedContext.state === "suspended") void sharedContext.resume().catch(() => undefined);
  return sharedContext;
}

/** Call from a click handler so later sounds are allowed to play. */
export function unlockCallAudio() {
  audioContext();
}

function beep(ctx: AudioContext, freqs: number[], start: number, length: number, volume: number) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.03);
  gain.gain.setValueAtTime(volume, start + length - 0.06);
  gain.gain.linearRampToValueAtTime(0, start + length);
  gain.connect(ctx.destination);
  for (const f of freqs) {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = f;
    osc.connect(gain);
    osc.start(start);
    osc.stop(start + length + 0.02);
  }
}

/**
 * Plays a tone pattern while `mode` is set:
 * - incoming: a soft three-note chime every 2.4 s
 * - outgoing: a classic ringback (425 Hz) every 3 s
 * Silently does nothing if the browser blocks audio.
 */
export function useCallTone(mode: "incoming" | "outgoing" | null) {
  useEffect(() => {
    if (!mode) return;
    const ctx = audioContext();
    if (!ctx) return;
    const play = () => {
      const t = ctx.currentTime + 0.05;
      if (mode === "incoming") {
        beep(ctx, [659.25], t, 0.22, 0.18);
        beep(ctx, [783.99], t + 0.25, 0.22, 0.18);
        beep(ctx, [1046.5], t + 0.5, 0.42, 0.16);
      } else {
        beep(ctx, [425], t, 1.0, 0.07);
      }
    };
    play();
    const id = window.setInterval(play, mode === "incoming" ? 2400 : 3000);
    return () => window.clearInterval(id);
  }, [mode]);
}

/** A short descending tone when a call ends. */
export function playHangupTone() {
  const ctx = audioContext();
  if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  beep(ctx, [480], t, 0.16, 0.08);
  beep(ctx, [360], t + 0.18, 0.22, 0.08);
}

/** Loudness of a stream's audio, 0..1, updated about 12 times a second. */
export function useAudioLevel(stream: MediaStream | null, enabled = true) {
  const [level, setLevel] = useState(0);
  const active = !!stream && enabled && stream.getAudioTracks().length > 0;

  useEffect(() => {
    if (!stream || !active) return;
    const ctx = audioContext();
    if (!ctx) return;
    let source: MediaStreamAudioSourceNode;
    try {
      source = ctx.createMediaStreamSource(stream);
    } catch {
      return;
    }
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.6;
    source.connect(analyser);
    const data = new Uint8Array(analyser.fftSize);
    let smoothed = 0;
    const id = window.setInterval(() => {
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        const v = (data[i] - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / data.length);
      smoothed = smoothed * 0.55 + Math.min(1, rms * 4) * 0.45;
      setLevel(Number(smoothed.toFixed(3)));
    }, 80);
    return () => {
      window.clearInterval(id);
      try {
        source.disconnect();
        analyser.disconnect();
      } catch {
        // already disconnected
      }
    };
  }, [stream, active]);

  return active ? level : 0;
}
