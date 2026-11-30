// WebAudio blips for the penalty game. Off by default; the AudioContext is
// only created when someone turns sound on.

type Ctx = typeof AudioContext;
let on = false;
let ctx: AudioContext | null = null;

function blip(freq: number, dur: number, type: OscillatorType, vol: number) {
  if (!on || !ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  const t = ctx.currentTime;
  o.type = type;
  o.frequency.value = freq;
  g.gain.value = vol;
  o.connect(g);
  g.connect(ctx.destination);
  o.start(t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.stop(t + dur);
}

export const Sound = {
  toggle() {
    on = !on;
    if (on && !ctx) {
      const AC: Ctx | undefined =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: Ctx }).webkitAudioContext;
      try {
        ctx = AC ? new AC() : null;
      } catch {
        ctx = null;
      }
    }
    void ctx?.resume?.();
    return on;
  },
  kick: () => blip(110, 0.08, 'sine', 0.08),
  goal: () =>
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, 0.18, 'triangle', 0.07), i * 70)),
  save: () => blip(160, 0.22, 'sawtooth', 0.06),
  miss: () => blip(220, 0.2, 'square', 0.04),
};
