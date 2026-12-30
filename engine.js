'use strict';

(function (root) {
  // Game & Watch style discrete-tick LCD catcher:
  // 4 chutes (0: Top-Left, 1: Bottom-Left, 2: Top-Right, 3: Bottom-Right)
  // Player stands at Left (pos 0) or Right (pos 1) — wait: 3 positions (0=Left, 1=Center, 2=Right)
  // with 3 chutes (Left, Center, Right) in Game A and 4 chutes mapped to 4 positions (0..3) in Game B!
  // Keeping pure LEFT / RIGHT 2-button control!
  const FIXED_DT = 1 / 60;
  const STEPS = 5; // 0..4 discrete LCD segments per lane (step 4 = catch line)
  const MAX_MISS = 3;

  function hashSeed(str) {
    let h = 2166136261 >>> 0;
    const s = String(str ?? 'lcd-beat');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h || 1;
  }

  function createRng(seedValue) {
    let a = typeof seedValue === 'number' ? (seedValue >>> 0) || 1 : hashSeed(seedValue);
    return function next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function createInitialState(options = {}) {
    const mode = options.mode === 'B' ? 'B' : 'A'; // Game A: 3 lanes, Game B: 4 lanes
    const lanes = mode === 'B' ? 4 : 3;
    const seed = options.seed ? String(options.seed) : `G${Math.floor(Math.random() * 1e9).toString(36)}`;
    return {
      status: 'idle', // 'idle' | 'playing' | 'paused' | 'gameover'
      mode,
      lanes,
      seed,
      catcher: Math.floor(lanes / 2), // 0 .. lanes-1
      items: [], // { lane, step }
      score: 0,
      misses: 0,
      tickTimer: 0,
      tickInterval: mode === 'B' ? 0.56 : 0.68,
      tickCount: 0,
      missFlash: 0,
      events: [],
      _rng: createRng(seed)
    };
  }

  function startRun(state, options = {}) {
    const mode = options.mode || state.mode || 'A';
    const next = createInitialState({ mode, seed: options.seed });
    next.status = 'playing';
    // Spawn first item right away so LCD feels alive on beat 1
    next.items.push({ lane: Math.floor(next._rng() * next.lanes), step: 0 });
    return next;
  }

  function pauseGame(state) {
    if (state.status !== 'playing') return false;
    state.status = 'paused';
    return true;
  }

  function resumeGame(state) {
    if (state.status !== 'paused') return false;
    state.status = 'playing';
    return true;
  }

  function moveCatcher(state, dir) {
    if (state.status !== 'playing') return false;
    const next = Math.max(0, Math.min(state.lanes - 1, state.catcher + dir));
    if (next === state.catcher) return false;
    state.catcher = next;
    state.events.push({ type: 'move', pos: next });
    return true;
  }

  function advanceBeat(state) {
    state.tickCount += 1;
    let caught = false;
    let missed = false;

    for (let i = state.items.length - 1; i >= 0; i--) {
      const it = state.items[i];
      it.step += 1;
      if (it.step >= STEPS) {
        if (it.lane === state.catcher) {
          state.score += 1;
          caught = true;
          // Classic Game & Watch mercy: clear misses at 100 and 200 points
          if ((state.score === 100 || state.score === 200) && state.misses > 0) {
            state.misses = 0;
            state.events.push({ type: 'bonus' });
          }
        } else {
          state.misses += 1;
          state.missFlash = 0.45;
          missed = true;
        }
        state.items.splice(i, 1);
      }
    }

    if (caught) state.events.push({ type: 'catch', score: state.score });
    if (missed) {
      if (state.misses >= MAX_MISS) {
        state.status = 'gameover';
        state.events.push({ type: 'gameover', score: state.score });
        return;
      }
      state.events.push({ type: 'miss', misses: state.misses });
    }

    // Progressive tempo tightening
    const baseInt = state.mode === 'B' ? 0.56 : 0.68;
    state.tickInterval = Math.max(0.24, baseInt - Math.floor(state.score / 10) * 0.025);

    // Spawn new item with fairness guarantee (never two items reaching catch line on same beat in different lanes)
    const maxActive = Math.min(state.lanes, 2 + Math.floor(state.score / 25));
    const hasStep0 = state.items.some(it => it.step === 0);
    if (!hasStep0 && state.items.length < maxActive && (state.items.length === 0 || state._rng() < 0.68)) {
      const lane = Math.floor(state._rng() * state.lanes);
      state.items.push({ lane, step: 0 });
    }

    state.events.push({ type: 'tick' });
  }

  function stepFixed(state, dt = FIXED_DT) {
    state.events = [];
    if (state.missFlash > 0) state.missFlash = Math.max(0, state.missFlash - dt);
    if (state.status !== 'playing') return state;

    state.tickTimer += dt;
    while (state.tickTimer >= state.tickInterval && state.status === 'playing') {
      state.tickTimer -= state.tickInterval;
      advanceBeat(state);
    }
    return state;
  }

  const api = {
    FIXED_DT,
    STEPS,
    MAX_MISS,
    createInitialState,
    startRun,
    pauseGame,
    resumeGame,
    moveCatcher,
    stepFixed
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.LcdBeatEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
