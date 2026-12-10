let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtor =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtor) {
      audioCtx = new AudioCtor();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  durationSec: number,
  type: OscillatorType = 'triangle',
  volume = 0.08,
  delaySec = 0
) {
  const ctx = getCtx();
  if (!ctx) return;
  const start = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + durationSec + 0.02);
}

export const soundFx = {
  diceRoll(enabled: boolean) {
    if (!enabled) return;
    playTone(220, 0.05, 'triangle', 0.06, 0);
    playTone(290, 0.05, 'triangle', 0.06, 0.055);
    playTone(360, 0.07, 'sine', 0.08, 0.11);
  },
  step(enabled: boolean) {
    if (!enabled) return;
    playTone(520, 0.05, 'sine', 0.05, 0);
  },
  cash(enabled: boolean) {
    if (!enabled) return;
    playTone(659.25, 0.08, 'sine', 0.07, 0);
    playTone(880, 0.14, 'sine', 0.08, 0.07);
  },
  capture(enabled: boolean) {
    if (!enabled) return;
    playTone(180, 0.12, 'sawtooth', 0.08, 0);
    playTone(110, 0.18, 'sawtooth', 0.09, 0.08);
  },
  powerUp(enabled: boolean) {
    if (!enabled) return;
    playTone(523.25, 0.08, 'triangle', 0.07, 0);
    playTone(659.25, 0.08, 'triangle', 0.07, 0.07);
    playTone(783.99, 0.14, 'triangle', 0.08, 0.14);
  },
  victory(enabled: boolean) {
    if (!enabled) return;
    playTone(523.25, 0.12, 'triangle', 0.09, 0);
    playTone(659.25, 0.12, 'triangle', 0.09, 0.11);
    playTone(783.99, 0.12, 'triangle', 0.09, 0.22);
    playTone(1046.5, 0.3, 'triangle', 0.11, 0.34);
  },
};
