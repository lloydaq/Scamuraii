// A soft, phone-like ringtone made with Web Audio, so there is no audio file to ship.
// Create it inside a click handler: browsers only allow sound that starts from a user gesture.

export type Ringtone = { start: () => void; stop: () => void };

const NOTES = [659.25, 523.25]; // E5 then C5: a gentle two-note ring, not a harsh beep
const RING_EVERY_MS = 2600;

export function createRingtone(): Ringtone {
  let ctx: AudioContext | null = null;
  let timer: ReturnType<typeof setInterval> | undefined;
  try {
    ctx = new AudioContext();
    void ctx.resume();
  } catch {
    ctx = null; // no audio support: the call screen still works silently
  }

  const ringOnce = () => {
    if (!ctx) return;
    const t0 = ctx.currentTime;
    for (let burst = 0; burst < 2; burst++) {
      NOTES.forEach((freq, i) => {
        const start = t0 + burst * 0.7 + i * 0.22;
        const osc = ctx!.createOscillator();
        const gain = ctx!.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(0.18, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.2);
        osc.connect(gain).connect(ctx!.destination);
        osc.start(start);
        osc.stop(start + 0.22);
      });
    }
    navigator.vibrate?.([400, 300, 400]);
  };

  return {
    start() {
      if (timer) return;
      ringOnce();
      timer = setInterval(ringOnce, RING_EVERY_MS);
    },
    stop() {
      clearInterval(timer);
      timer = undefined;
      navigator.vibrate?.(0);
      void ctx?.close().catch(() => {});
      ctx = null;
    },
  };
}
