'use strict';

(function (root) {
  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (!ctx && typeof AudioContext !== 'undefined') {
      try { ctx = new AudioContext(); } catch { return null; }
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function beep(freq, dur, gainVal = 0.065, delay = 0) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + dur + 0.008);
  }

  const api = {
    setMuted(val) { muted = Boolean(val); },
    tick() { beep(980, 0.024, 0.035); },
    move() { beep(640, 0.022, 0.045); },
    catch() { beep(1480, 0.055, 0.07); },
    miss() {
      beep(320, 0.12, 0.08, 0);
      beep(220, 0.16, 0.08, 0.13);
    },
    bonus() {
      beep(1046, 0.06, 0.07, 0);
      beep(1318, 0.06, 0.07, 0.07);
      beep(1568, 0.10, 0.07, 0.14);
    },
    release() {
      if (!ctx) return;
      try {
        if (typeof ctx.close === 'function') ctx.close().catch(() => {});
        else if (typeof ctx.suspend === 'function') ctx.suspend().catch(() => {});
      } catch {}
      ctx = null;
    }
  };

  if (typeof root.addEventListener === 'function') {
    root.addEventListener('pagehide', () => api.release());
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.LcdBeatAudio = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
