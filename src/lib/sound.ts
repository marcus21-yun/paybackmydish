export type ScanSound = { play(): void; close(): void };

/** 외부 음원 없이 짧은 셔터+도장 효과음을 합성한다. */
export function createScanSound(): ScanSound | null {
  const w = window as typeof window & { webkitAudioContext?: typeof AudioContext };
  const Audio = w.AudioContext ?? w.webkitAudioContext;
  if (!Audio) return null;
  const ctx = new Audio();
  const tone = (frequency: number, start: number, duration: number, type: OscillatorType, volume: number) => {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.01);
  };
  return {
    play() {
      void ctx.resume();
      const t = ctx.currentTime + 0.01;
      tone(1500, t, 0.045, 'square', 0.04);
      tone(1050, t + 0.055, 0.04, 'square', 0.035);
      tone(150, t + 0.13, 0.12, 'sine', 0.12);
    },
    close() { void ctx.close(); },
  };
}
