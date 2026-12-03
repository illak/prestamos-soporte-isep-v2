let audioCtx = null;
let isMuted = false;

function getContext() {
  if (typeof window === 'undefined') return null;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audioCtx) {
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, durationMs, type = 'square', gainValue = 0.06, delayMs = 0) {
  if (isMuted) return;
  const ctx = getContext();
  if (!ctx) return;

  try {
    const startTime = ctx.currentTime + delayMs / 1000;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(gainValue, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + durationMs / 1000);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + durationMs / 1000 + 0.02);
  } catch {
    // Ignorar errores de audio en navegadores restrictivos
  }
}

export function setTotemSoundMuted(muted) {
  isMuted = Boolean(muted);
}

export function playTap() {
  playTone(720, 45, 'square', 0.035);
}

export function playScan() {
  playTone(880, 70, 'square', 0.055, 0);
  playTone(1320, 110, 'square', 0.055, 75);
}

export function playSuccess() {
  playTone(523.25, 80, 'square', 0.05, 0);
  playTone(659.25, 80, 'square', 0.05, 85);
  playTone(783.99, 130, 'square', 0.055, 170);
}

export function playError() {
  playTone(220, 140, 'sawtooth', 0.06, 0);
  playTone(165, 220, 'sawtooth', 0.06, 150);
}
