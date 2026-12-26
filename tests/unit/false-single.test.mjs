import test from 'node:test';
import assert from 'node:assert/strict';
import { measure, replay } from '../../tools/money/false-single.mjs';

const frozenCommit = 'a'.repeat(40);
const scene = (id, visible, extra) => ({ id, raw: id + '.f32', currency: 'ILS', source: 'real',
  notes: 2, visible, recognizable: true, overlap: true, ...extra });
const score = (scenes) => measure({ frozenCommit, scenes }, (s) => s.answer ?? { state: 'one', sure: false }).groups;

test('count tentative singles and separate excluded scenes, controls and sources', () => {
  const groups = score([scene('a', 24), scene('b', 25), scene('c', 50, { overlap: false }),
    scene('d', 75, { answer: { state: 'many' } }), scene('e', 76), scene('f', 90, { recognizable: false }),
    scene('g', 50, { currency: 'USD' }), scene('h', 50, { source: 'made' }),
    scene('i', null, { notes: 1, answer: { state: 'unknown' } }), scene('j', null, { notes: 1 })]);
  const g = groups['real/ILS'];
  assert.deepEqual(g.eligible, { scenes: 4, overlapping: 3, falseSingles: 3 });
  assert.deepEqual(g.single, { scenes: 2, unnamed: 1 });
  assert.deepEqual(g.byVisibility['50-75'], { scenes: 2, namedOne: 1, uncertain: 1 });
  assert.equal(groups['made/ILS'].eligible.scenes, 1);
  assert.equal(groups['real/USD'].eligible.scenes, 1);
});
test('reject duplicate or unannotated scenes', () => {
  assert.throws(() => score([scene('a', 50), scene('a', 60)]), /duplicate/);
  assert.throws(() => score([scene('b')]), /annotation/);
});
test('replay a synthetic raw dump through the production decoder and decision', () => {
  const frame = { width: 640, height: 640 };
  const data = new Float32Array(336);
  const read = () => new Uint8Array(data.buffer);
  assert.equal(replay(frame, read).state, 'none');
  data.set([0.1, 0.1, 0.9, 0.45, 1, 0]);
  data[72] = 1;
  assert.equal(replay(frame, read).state, 'one');
  data.set([0.1, 0.55, 0.9, 0.9, 1, 0], 6);
  data[94] = 1;
  assert.equal(replay(frame, read).state, 'many');
  assert.throws(() => replay(frame, () => new Uint8Array(3)), /dump size/);
});
