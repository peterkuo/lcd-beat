import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Engine = require('../engine.js');

test('catching falling LCD segment increments score and 3 misses end game', () => {
  const s = Engine.startRun(Engine.createInitialState({ mode: 'A', seed: 'lcd-1' }), { mode: 'A', seed: 'lcd-1' });
  s.items = [{ lane: 1, step: Engine.STEPS - 1 }];
  s.catcher = 1;
  s.tickTimer = s.tickInterval;
  Engine.stepFixed(s);
  assert.equal(s.score, 1);
  assert.equal(s.misses, 0);

  // Force 3 misses
  for (let m = 0; m < Engine.MAX_MISS; m++) {
    s.items = [{ lane: 0, step: Engine.STEPS - 1 }];
    s.catcher = 2;
    s.tickTimer = s.tickInterval;
    Engine.stepFixed(s);
  }
  assert.equal(s.status, 'gameover');
});

test('Game B opens 4 lanes and 100-point milestone clears accumulated misses', () => {
  const s = Engine.startRun(Engine.createInitialState({ mode: 'B', seed: 'lcd-2' }), { mode: 'B', seed: 'lcd-2' });
  assert.equal(s.lanes, 4);
  s.score = 99;
  s.misses = 2;
  s.items = [{ lane: 3, step: Engine.STEPS - 1 }];
  s.catcher = 3;
  s.tickTimer = s.tickInterval;
  Engine.stepFixed(s);
  assert.equal(s.score, 100);
  assert.equal(s.misses, 0, 'Reaching 100 points must clear misses');
});
