import test from 'node:test';
import assert from 'node:assert/strict';
import { download } from '../../web/app/download.js';

test('model timeout follows progress, not total elapsed time', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let signal, stream;
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    signal = options.signal;
    return new Response(new ReadableStream({
      start(controller) {
        stream = controller;
        signal.addEventListener('abort', () => stream.error(signal.reason));
      },
    }));
  });
  const result = download('model', 3, undefined, 100);
  for (const value of [1, 2, 3]) {
    t.mock.timers.tick(80);
    assert.equal(signal.aborted, false);
    stream.enqueue(Uint8Array.of(value));
    await new Promise(setImmediate);
  }
  stream.close();
  assert.deepEqual(await result, Uint8Array.of(1, 2, 3));
  t.mock.timers.tick(100);
  assert.equal(signal.aborted, false);

  const stalled = download('model', 3, undefined, 100);
  stream.enqueue(Uint8Array.of(1));
  await new Promise(setImmediate);
  t.mock.timers.tick(100);
  await assert.rejects(stalled, { name: 'AbortError' });
});
