/**
 * Web Audio API tabanlı tarayıcı bildirim sesi yöneticisi.
 * Harici ses dosyasına ihtiyaç duymadan tüm tarayıcılarda ve GitHub Pages'te çalışır.
 */

const SOUND_PREF_KEY = 'volatileshop_admin_sound_enabled';

let audioCtx = null;

function getAudioContext() {
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      audioCtx = new AudioCtx();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSoundEnabled() {
  const saved = localStorage.getItem(SOUND_PREF_KEY);
  return saved === null ? true : saved === 'true';
}

export function setSoundEnabled(enabled) {
  localStorage.setItem(SOUND_PREF_KEY, String(Boolean(enabled)));
}

export function unlockAudio() {
  try {
    getAudioContext();
  } catch {
    // Sessizce geç
  }
}

/**
 * Yeni talep geldiğinde çalan çift tonlu neon bildirim sesi.
 */
export function playNotificationSound(force = false) {
  if (!force && !isSoundEnabled()) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [
      { freq: 659.25, start: 0.0, duration: 0.14 },  // E5
      { freq: 987.77, start: 0.11, duration: 0.16 }, // B5
      { freq: 1318.51, start: 0.23, duration: 0.28 } // E6
    ];

    notes.forEach(({ freq, start, duration }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + start);

      gain.gain.setValueAtTime(0.001, now + start);
      gain.gain.exponentialRampToValueAtTime(0.22, now + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + start + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + start);
      osc.stop(now + start + duration + 0.02);
    });
  } catch (err) {
    console.warn('Bildirim sesi çalınamadı:', err);
  }
}
