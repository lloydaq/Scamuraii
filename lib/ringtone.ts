// A soft, phone-like ringtone. It is generated in the browser as a short WAV loop, so there is no
// audio file to ship, and played through ONE shared <audio> element.
//
// Why one shared element: phones only let a page play sound after a tap. A call from the family
// arrives from a background check, not a tap, so the sound must already be unlocked by then.
// Once an <audio> element has played from a tap, the browser lets that same element play again
// later without one (iPhone Safari needs exactly this; Android Chrome allows it after any tap).
// An <audio> element also rings when an iPhone's silent switch is on, which Web Audio does not.

export type Ringtone = { start: () => void; stop: () => void };

const SAMPLE_RATE = 22050;
const LOOP_SECONDS = 2.6; // one ring every 2.6 s, like a phone
const NOTES = [659.25, 523.25]; // E5 then C5: a gentle two-note ring, not a harsh beep
const NOTE_SECONDS = 0.28;
const NOTE_GAP = 0.04;
const BURSTS = [0, 0.75]; // two quick two-note rings, then a pause
const VOLUME = 0.55;
const VIBRATE: number[] = [400, 300, 400];

let audio: HTMLAudioElement | null = null;
let unlocked = false;
let wantRinging = false;
let vibrateTimer: ReturnType<typeof setInterval> | undefined;

/** Builds the ring as a 16-bit mono WAV and returns a blob URL for it. */
function ringtoneUrl(): string {
  const total = Math.round(SAMPLE_RATE * LOOP_SECONDS);
  const pcm = new Int16Array(total);
  for (const burst of BURSTS) {
    NOTES.forEach((freq, i) => {
      const start = Math.round((burst + i * (NOTE_SECONDS + NOTE_GAP)) * SAMPLE_RATE);
      const length = Math.round(NOTE_SECONDS * SAMPLE_RATE);
      for (let n = 0; n < length && start + n < total; n++) {
        const t = n / SAMPLE_RATE;
        const attack = Math.min(1, t / 0.015); // no click at the start
        const envelope = attack * Math.exp(-t * 7); // bell-like fade
        // A little second harmonic makes it carry on small phone speakers.
        const wave = Math.sin(2 * Math.PI * freq * t) + 0.25 * Math.sin(4 * Math.PI * freq * t);
        pcm[start + n] = Math.round(Math.max(-1, Math.min(1, (wave / 1.25) * envelope * VOLUME)) * 32767);
      }
    });
  }

  const header = new DataView(new ArrayBuffer(44));
  const text = (offset: number, s: string) => [...s].forEach((c, i) => header.setUint8(offset + i, c.charCodeAt(0)));
  text(0, "RIFF");
  header.setUint32(4, 36 + pcm.byteLength, true);
  text(8, "WAVE");
  text(12, "fmt ");
  header.setUint32(16, 16, true); // fmt chunk size
  header.setUint16(20, 1, true); // PCM
  header.setUint16(22, 1, true); // mono
  header.setUint32(24, SAMPLE_RATE, true);
  header.setUint32(28, SAMPLE_RATE * 2, true); // bytes per second
  header.setUint16(32, 2, true); // bytes per sample
  header.setUint16(34, 16, true); // bits per sample
  text(36, "data");
  header.setUint32(40, pcm.byteLength, true);
  return URL.createObjectURL(new Blob([header.buffer, pcm.buffer], { type: "audio/wav" }));
}

function element(): HTMLAudioElement | null {
  if (typeof window === "undefined") return null;
  if (!audio) {
    try {
      audio = new Audio(ringtoneUrl());
      audio.loop = true;
      audio.preload = "auto";
    } catch {
      audio = null; // no audio support: the call screen still works silently
    }
  }
  return audio;
}

/**
 * Call this inside a tap. It lets the phone ring with sound later, when a call arrives on its own.
 * With `preview`, the parent hears one short ring so they know the volume is up.
 * Resolves true if sound is allowed.
 */
export async function unlockRingtone(opts: { preview?: boolean } = {}): Promise<boolean> {
  const a = element();
  if (!a) return false;
  if (unlocked && !opts.preview) return true;
  const preview = Boolean(opts.preview) && !wantRinging;
  a.muted = !preview && !wantRinging;
  try {
    a.currentTime = 0;
    await a.play();
    unlocked = true;
  } catch {
    a.muted = false;
    return false;
  }
  if (preview) {
    await new Promise((r) => setTimeout(r, 1500));
  }
  if (!wantRinging) {
    a.pause();
    a.currentTime = 0;
  }
  a.muted = false;
  return true;
}

export const ringtoneUnlocked = () => unlocked;

/**
 * A ringtone handle for one incoming call. All handles share the one unlocked <audio> element.
 * Created inside a tap (as the drill page does), it also unlocks the sound there and then.
 */
export function createRingtone(): Ringtone {
  void unlockRingtone();
  return {
    start() {
      const a = element();
      wantRinging = true;
      if (a) {
        a.muted = false;
        a.currentTime = 0;
        a.play().catch(() => {}); // blocked if the parent never tapped: the screen still shows the call
      }
      navigator.vibrate?.(VIBRATE);
      clearInterval(vibrateTimer);
      vibrateTimer = setInterval(() => navigator.vibrate?.(VIBRATE), LOOP_SECONDS * 1000);
    },
    stop() {
      wantRinging = false;
      clearInterval(vibrateTimer);
      vibrateTimer = undefined;
      navigator.vibrate?.(0);
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
    },
  };
}
