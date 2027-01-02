'use strict';

(() => {
  const Engine = globalThis.LcdBeatEngine;
  const AudioFx = globalThis.LcdBeatAudio;
  const el = id => document.getElementById(id);

  const STORAGE = {
    lang: 'lcd-beat.language',
    theme: 'lcd-beat.theme',
    muted: 'lcd-beat.muted',
    bestA: 'lcd-beat.best.A',
    bestB: 'lcd-beat.best.B'
  };

  const language = el('language');
  const dialog = document.querySelector('dialog');
  const toast = el('toast');
  let toastTimer = 0;

  function showToast(message, durationMs = 1800) {
    if (!toast) return;
    clearTimeout(toastTimer);
    toast.textContent = String(message ?? '');
    if (typeof toast.showPopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
      try { toast.showPopover(); } catch {}
    }
    toast.classList.add('show');
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
      if (typeof toast.hidePopover === 'function') {
        try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
      }
    }, durationMs);
  }

  let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
  try { choice ||= matchLanguage(localStorage.getItem(STORAGE.lang)); } catch {}
  el('version').textContent = RELEASE;
  language.add(new Option('', 'auto'));
  for (const [code, text] of Object.entries(messages)) {
    language.add(new Option(text.name, code));
  }

  function currentT() {
    const code = choice || detectLanguage(navigator.languages, navigator.language);
    return { code, t: messages[code] || messages.en };
  }
  function readStore(key, fallback = '') {
    try { const v = localStorage.getItem(key); return v === null ? fallback : v; } catch { return fallback; }
  }
  function writeStore(key, val) { try { localStorage.setItem(key, String(val)); } catch {} }

  // Default to authentic LCD theme for LCD Beat, toggleable to GEO
  let theme = readStore(STORAGE.theme, 'lcd') === 'geo' ? 'geo' : 'lcd';
  let muted = readStore(STORAGE.muted, '0') === '1';
  AudioFx.setMuted(muted);

  function getBest(mode) {
    return parseInt(readStore(mode === 'B' ? STORAGE.bestB : STORAGE.bestA, '0'), 10) || 0;
  }
  function saveBest(mode, score) {
    if (score > getBest(mode)) {
      writeStore(mode === 'B' ? STORAGE.bestB : STORAGE.bestA, score);
      return true;
    }
    return false;
  }

  let state = Engine.createInitialState({ mode: 'A' });
  let isNewBest = false;

  globalThis.webAppCanReload = () => state.status === 'idle' || state.status === 'gameover';

  function applyTheme() {
    document.body.dataset.theme = theme;
    el('themeToggle').textContent = theme === 'lcd' ? 'LCD' : 'GEO';
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', theme === 'lcd' ? '#d9dfc9' : '#f5f3ec');
  }
  function applyMuteUI() {
    el('muteBtn').setAttribute('aria-pressed', String(muted));
    el('iconSoundOn').hidden = muted;
    el('iconSoundOff').hidden = !muted;
  }

  function syncUI() {
    const { t } = currentT();
    const best = Math.max(state.score, getBest(state.mode));
    const bpm = Math.round(60 / state.tickInterval);

    el('scoreVal').textContent = String(state.score);
    el('bestVal').textContent = String(best);
    el('missVal').textContent = `${state.misses} / ${Engine.MAX_MISS}`;
    el('bpmVal').textContent = String(bpm);

    el('mScoreVal').textContent = String(state.score);
    el('mBestVal').textContent = String(best);
    el('mMissVal').textContent = `${state.misses}/${Engine.MAX_MISS}`;

    el('modeA').classList.toggle('active', state.mode === 'A');
    el('modeA').setAttribute('aria-pressed', String(state.mode === 'A'));
    el('modeB').classList.toggle('active', state.mode === 'B');
    el('modeB').setAttribute('aria-pressed', String(state.mode === 'B'));
    el('idleModeTag').textContent = state.mode === 'B' ? (t.gameB || 'GAME B') : (t.gameA || 'GAME A');

    const pauseDisabled = state.status === 'idle' || state.status === 'gameover';
    el('pauseBtn').disabled = pauseDisabled;
    el('pauseBtn').textContent = state.status === 'paused' ? t.resume : t.pause;
    el('mPauseBtn').disabled = pauseDisabled;

    el('stageOverlay').hidden = state.status === 'playing';
    el('panelIdle').hidden = state.status !== 'idle';
    el('panelPaused').hidden = state.status !== 'paused';
    el('panelGameOver').hidden = state.status !== 'gameover';

    if (state.status === 'gameover') {
      el('newBestBadge').hidden = !isNewBest;
      el('finalScoreVal').textContent = String(state.score);
    }
  }

  function translate() {
    const { code, t } = currentT();
    document.documentElement.lang = code;
    document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
    document.title = t.appTitle || 'LCD Beat';
    language.options[0].textContent = t.auto;
    language.value = choice || 'auto';
    for (const id of ['language', 'help', 'close']) {
      if (el(id) && t[id]) el(id).setAttribute('aria-label', t[id]);
    }
    for (const node of document.querySelectorAll('[data-text]')) {
      const key = node.dataset.text;
      if (t[key] !== undefined) node.textContent = t[key];
    }
    const moreApps = el('moreApps');
    if (moreApps) moreApps.setAttribute('aria-label', t.moreAppsAria);
    const fb = el('feedback');
    if (fb) {
      const ver = typeof RELEASE === 'string' ? RELEASE : '';
      const params = new URLSearchParams({ app: 'lcd-beat', v: ver, lang: code });
      fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
    }
    syncUI();
  }

  language.onchange = () => {
    choice = matchLanguage(language.value);
    try {
      if (choice) localStorage.setItem(STORAGE.lang, choice);
      else localStorage.removeItem(STORAGE.lang);
    } catch {}
    if (location.protocol !== 'file:') {
      const url = new URL(location.href);
      url.searchParams.delete('lang');
      history.replaceState(null, '', url);
    }
    translate();
  };
  window.addEventListener('languagechange', () => { if (!choice) translate(); });

  function handleStart(modeOverride = null) {
    const mode = modeOverride || state.mode;
    isNewBest = false;
    state = Engine.startRun(state, { mode });
    syncUI();
  }

  function handleModeSwitch(mode) {
    isNewBest = false;
    state = Engine.createInitialState({ mode });
    syncUI();
  }

  function handleMove(dir) {
    if (state.status === 'idle') {
      handleStart();
      return;
    }
    if (Engine.moveCatcher(state, dir)) {
      AudioFx.move();
    }
  }

  function handlePauseToggle() {
    if (state.status === 'playing') { Engine.pauseGame(state); syncUI(); }
    else if (state.status === 'paused') { Engine.resumeGame(state); syncUI(); }
  }

  async function handleShare() {
    const { t } = currentT();
    const displayScore = state.score > 0 ? state.score : getBest(state.mode);
    let url = '';
    if (/^https?:$/.test(location.protocol)) {
      url = new URL(location.origin + location.pathname).toString();
    }
    const title = t.appTitle || 'LCD Beat';
    const text = `${title} (GAME ${state.mode}) — ${displayScore}`;
    const summary = url ? `${text}\n${url}` : text;
    if (typeof navigator.share === 'function') {
      try { await navigator.share(url ? { title, text, url } : { title, text }); return; } catch (err) { if (err?.name === 'AbortError') return; }
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try { await navigator.clipboard.writeText(summary); showToast(t.shareCopied); return; } catch {}
    }
    try {
      const area = document.createElement('textarea');
      area.value = summary;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.append(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      showToast(ok ? t.shareCopied : t.shareFailed);
    } catch { showToast(t.shareFailed); }
  }

  el('help').onclick = () => { if (state.status === 'playing') { Engine.pauseGame(state); syncUI(); } dialog.showModal(); };
  el('themeToggle').onclick = () => { theme = theme === 'lcd' ? 'geo' : 'lcd'; writeStore(STORAGE.theme, theme); applyTheme(); };
  el('muteBtn').onclick = () => { muted = !muted; AudioFx.setMuted(muted); writeStore(STORAGE.muted, muted ? '1' : '0'); applyMuteUI(); };
  el('startBtn').onclick = () => handleStart();
  el('retryBtn').onclick = () => handleStart();
  el('resumeBtn').onclick = () => handlePauseToggle();
  el('overlayRestartBtn').onclick = () => handleStart();
  el('pauseBtn').onclick = () => handlePauseToggle();
  el('mPauseBtn').onclick = () => handlePauseToggle();
  el('restartBtn').onclick = () => handleStart();
  el('modeA').onclick = () => handleModeSwitch('A');
  el('modeB').onclick = () => handleModeSwitch('B');
  el('share').onclick = () => handleShare();
  el('overlayShareBtn').onclick = () => handleShare();

  el('btnLeft').onclick = () => handleMove(-1);
  el('btnRight').onclick = () => handleMove(1);

  window.addEventListener('keydown', e => {
    if (dialog.open) return;
    if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { e.preventDefault(); handleMove(-1); }
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { e.preventDefault(); handleMove(1); }
    else if (e.key === ' ' || e.key === 'Enter') {
      if (state.status === 'idle' || state.status === 'gameover') { e.preventDefault(); handleStart(); }
    } else if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
      if (state.status === 'playing' || state.status === 'paused') { e.preventDefault(); handlePauseToggle(); }
    } else if ((e.key === 'm' || e.key === 'M') && !e.ctrlKey && !e.metaKey) { el('muteBtn').click(); }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.status === 'playing') { Engine.pauseGame(state); syncUI(); }
  });
  window.addEventListener('blur', () => {
    if (state.status === 'playing') { Engine.pauseGame(state); syncUI(); }
  });

  const canvas = el('lcd');
  const ctx = canvas.getContext('2d');

  function getPalette() {
    if (theme === 'lcd') {
      return { bg: '#b4c096', ghost: 'rgba(30,39,27,0.11)', ink: '#1e271b', warn: '#1e271b' };
    }
    return { bg: '#1c2023', ghost: 'rgba(245,243,236,0.09)', ink: '#49a078', warn: '#d9534f' };
  }

  function render() {
    const pal = getPalette();
    const w = canvas.width, h = canvas.height;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);

    // Top LCD status strip: GAME A/B, MISS icons, 4-digit score
    ctx.font = '700 13px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillStyle = pal.ink;
    ctx.textAlign = 'left';
    ctx.fillText(`GAME ${state.mode}`, 16, 26);

    // 3 Miss segment markers
    for (let m = 0; m < Engine.MAX_MISS; m++) {
      const mx = w / 2 - 26 + m * 22;
      ctx.fillStyle = m < state.misses ? pal.warn : pal.ghost;
      ctx.fillRect(mx, 14, 14, 14);
      if (m < state.misses) {
        ctx.strokeStyle = pal.bg;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(mx + 3, 17); ctx.lineTo(mx + 11, 25);
        ctx.moveTo(mx + 11, 17); ctx.lineTo(mx + 3, 25);
        ctx.stroke();
      }
    }

    ctx.fillStyle = pal.ink;
    ctx.textAlign = 'right';
    ctx.font = '800 18px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText(String(state.score).padStart(4, '0'), w - 16, 27);

    // Divider line
    ctx.fillStyle = pal.ghost;
    ctx.fillRect(14, 38, w - 28, 2);

    // Discrete LCD segments: lanes × STEPS + catcher row
    const padX = 36;
    const spanW = w - padX * 2;
    const laneStep = spanW / (state.lanes - 1);
    const activeSet = new Set(state.items.map(it => `${it.lane}:${it.step}`));

    for (let l = 0; l < state.lanes; l++) {
      const lx = padX + l * laneStep;
      // Falling segments (steps 0..4)
      for (let s = 0; s < Engine.STEPS; s++) {
        const sy = 56 + s * 36;
        const on = activeSet.has(`${l}:${s}`);
        ctx.fillStyle = on ? pal.ink : pal.ghost;
        ctx.beginPath();
        ctx.arc(lx, sy, 11, 0, Math.PI * 2);
        ctx.fill();
        if (on) {
          ctx.fillStyle = pal.bg;
          ctx.beginPath();
          ctx.arc(lx, sy, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Catcher segment at bottom
      const isCatcher = l === state.catcher;
      ctx.fillStyle = isCatcher ? pal.ink : pal.ghost;
      ctx.fillRect(lx - 24, 242, 48, 12);
      ctx.fillRect(lx - 24, 232, 8, 12);
      ctx.fillRect(lx + 16, 232, 8, 12);
      // Handheld figure base
      ctx.fillRect(lx - 10, 258, 20, 18);
    }

    // Brief miss flash border
    if (state.missFlash > 0) {
      ctx.strokeStyle = pal.warn;
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, w - 6, h - 6);
    }
  }

  let lastTime = performance.now();
  let accumulator = 0;

  function frame(now) {
    const rawDt = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    accumulator += rawDt;

    let changed = false;
    while (accumulator >= Engine.FIXED_DT) {
      const prevStatus = state.status;
      Engine.stepFixed(state, Engine.FIXED_DT);
      accumulator -= Engine.FIXED_DT;
      for (const ev of state.events) {
        if (ev.type === 'catch') { AudioFx.catch(); changed = true; }
        else if (ev.type === 'bonus') { AudioFx.bonus(); changed = true; }
        else if (ev.type === 'miss') { AudioFx.miss(); changed = true; }
        else if (ev.type === 'gameover') { AudioFx.miss(); isNewBest = saveBest(state.mode, state.score); changed = true; }
        else if (ev.type === 'tick') AudioFx.tick();
      }
      if (state.status !== prevStatus) changed = true;
    }

    render();
    if (changed) syncUI();
    requestAnimationFrame(frame);
  }

  applyTheme();
  applyMuteUI();
  translate();
  requestAnimationFrame(frame);
})();

;(function () {
  const fsBtn = document.getElementById('fullscreenBtn');
  const fsExitBtn = document.getElementById('fsExitBtn');
  const fsTarget = document.querySelector('.play-col, .stage-col, main');
  if (!fsBtn || !fsTarget) return;
  if (!document.fullscreenEnabled) {
    fsBtn.hidden = true;
    return;
  }
  function toggleFs() {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(function () {});
    } else {
      fsTarget.requestFullscreen().catch(function () {});
    }
  }
  function syncFs() {
    const isFs = !!document.fullscreenElement;
    if (fsExitBtn) fsExitBtn.hidden = !isFs;
  }
  fsBtn.addEventListener('click', toggleFs);
  if (fsExitBtn) fsExitBtn.addEventListener('click', toggleFs);
  document.addEventListener('fullscreenchange', syncFs);
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (document.querySelector('dialog[open]')) return;
    if (e.key && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      toggleFs();
    }
  });
})();

;(() => {
  const b = typeof document !== 'undefined' && document.getElementById('helpShareApp');
  if (!b || b.dataset.boundShareApp) return;
  b.dataset.boundShareApp = '1';
  b.addEventListener('click', async () => {
    const u = (location.protocol === 'http:' || location.protocol === 'https:') ? (location.origin + location.pathname) : location.href;
    const title = document.title || '';
    try {
      if (navigator.share) { await navigator.share({ title, url: u }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(u); } catch { const ta = document.createElement('textarea'); ta.value = u; ta.setAttribute('readonly',''); ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch {} document.body.removeChild(ta); }
  });
})();

/* Retro Encyclopedia Fullscreen Max-Fill Fit v2 */
;(function () {
  function fitFsCanvas() {
    const fsEl = document.fullscreenElement;
    const all = document.querySelectorAll('canvas:not(#contactSheet)');
    if (!fsEl) {
      all.forEach(function (cv) {
        cv.style.removeProperty('width');
        cv.style.removeProperty('height');
      });
      return;
    }
    const cv = fsEl.querySelector('canvas:not(#contactSheet)');
    if (!cv) return;
    const wrap = cv.parentElement || fsEl;
    const availW = Math.max(100, wrap.clientWidth);
    const availH = Math.max(100, wrap.clientHeight);
    const cw = cv.width || 480;
    const ch = cv.height || 320;
    const scale = Math.min(availW / cw, availH / ch);
    cv.style.setProperty('width', Math.floor(cw * scale) + 'px', 'important');
    cv.style.setProperty('height', Math.floor(ch * scale) + 'px', 'important');
  }
  function scheduleFit() {
    fitFsCanvas();
    requestAnimationFrame(fitFsCanvas);
    setTimeout(fitFsCanvas, 120);
  }
  document.addEventListener('fullscreenchange', scheduleFit);
  window.addEventListener('resize', function () {
    if (document.fullscreenElement) fitFsCanvas();
  });
})();
