import { useCallback, useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

const seconds = 7;
const sampleRate = 24000;

// Illustrative sound only. Keep the rattle separate so a speed trial can
// change the mix without restarting the motor or extending the sample.
export function fillPumpSound(motor: Float32Array, gravel: Float32Array) {
  const radians = (2 * Math.PI) / sampleRate;
  let flow = 0,
    impact = 0,
    decay = 0,
    pitch = 0,
    phase = 0;
  for (let i = 0; i < motor.length; i++) {
    const noise = 2 * Math.random() - 1;
    flow += 0.14 * (noise - flow);
    // A slightly uneven 30 rev/s motor, its harmonics and seven vanes.
    const shaft = 30 * radians * i + 0.045 * Math.sin(0.8 * radians * i);
    motor[i] =
      0.018 * Math.sin(2 * shaft) +
      0.014 * Math.sin(4 * shaft) +
      0.009 * Math.sin(7 * shaft) +
      0.075 * flow;

    // Short, irregular impacts with a different ringing tail each time.
    if (Math.random() < 80 / sampleRate) {
      impact = 0.035 + 0.14 * Math.random() ** 2;
      decay = 0.976 + 0.017 * Math.random();
      pitch = (750 + 2700 * Math.random()) * radians;
      phase = 0;
    }
    gravel[i] = impact * (0.6 * noise + 0.4 * Math.sin(phase));
    phase += pitch;
    impact *= decay;
  }
}

type PumpState = { speed: number; cavitating: boolean; stopped: boolean };

function play(
  context: AudioContext,
  speed: number,
  cavitating: boolean,
  stop: () => void
) {
  // Eight seconds of material covers the seven-second sample at up to 110%.
  const buffer = context.createBuffer(2, 8 * sampleRate, sampleRate);
  fillPumpSound(buffer.getChannelData(0), buffer.getChannelData(1));
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = speed / 100;
  const channels = context.createChannelSplitter(2);
  const rattle = context.createGain();
  rattle.gain.value = Number(cavitating);
  const volume = context.createGain();
  source.connect(channels);
  channels.connect(volume, 0);
  channels.connect(rattle, 1);
  rattle.connect(volume);
  volume.connect(context.destination);

  const start = context.currentTime;
  volume.gain.setValueAtTime(0, start);
  volume.gain.linearRampToValueAtTime(1, start + 0.05);
  volume.gain.setValueAtTime(1, start + seconds - 0.12);
  volume.gain.linearRampToValueAtTime(0, start + seconds);
  source.start(start);
  source.stop(start + seconds);
  // Also close a context that stays suspended despite the user's click.
  const timer = window.setTimeout(stop, seconds * 1000);
  return {
    update(speed: number, cavitating: boolean) {
      source.playbackRate.setTargetAtTime(
        speed / 100,
        context.currentTime,
        0.05
      );
      rattle.gain.setTargetAtTime(
        Number(cavitating),
        context.currentTime,
        0.025
      );
    },
    close() {
      window.clearTimeout(timer);
      source.disconnect();
      void context.close().catch(() => {});
    },
  };
}

export default function PumpSound({ speed, cavitating, stopped }: PumpState) {
  const active = useRef<ReturnType<typeof play> | null>(null);
  const [status, setStatus] = useState<"idle" | "playing" | "unavailable">(
    "idle"
  );
  const disabled = stopped || !Number.isFinite(speed) || speed <= 0;
  const stop = useCallback(() => {
    if (!active.current) return;
    active.current.close();
    active.current = null;
    setStatus("idle");
  }, []);

  useEffect(() => {
    if (disabled) return stop();
    try {
      active.current?.update(speed, cavitating);
    } catch {
      stop();
      setStatus("unavailable");
    }
  }, [disabled, speed, cavitating, stop]);

  useEffect(() => {
    const hide = () => {
      if (document.hidden) stop();
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", stop);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", stop);
      active.current?.close();
      active.current = null;
    };
  }, [stop]);

  if (typeof AudioContext !== "function" || status === "unavailable")
    return null;

  function toggle() {
    if (active.current) return stop();
    if (disabled || document.hidden) return;
    let context: AudioContext | undefined;
    try {
      context = new AudioContext();
      const clip = play(context, speed, cavitating, stop);
      active.current = clip;
      setStatus("playing");
      void context.resume().catch(() => {
        if (active.current !== clip) return;
        stop();
        setStatus("unavailable");
      });
    } catch {
      if (active.current) stop();
      else void context?.close().catch(() => {});
      setStatus("unavailable");
    }
  }

  const playing = status === "playing";
  const Icon = playing ? VolumeX : Volume2;
  const label = disabled
    ? "Listen unavailable while the pump is stopped"
    : playing
      ? "Stop sound"
      : `Listen to ${seconds} seconds of simulated pump noise at ${speed}% speed`;
  return (
    <button
      type="button"
      className="ec-pump-sound"
      disabled={disabled}
      onClick={toggle}
      title={label}
      aria-label={label}
    >
      <Icon size={16} aria-hidden />
      {playing ? "Stop sound" : "Listen"}
    </button>
  );
}
