// Offline still-image replay for GATE1. See FALSE_SINGLE.md for the annotation protocol.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { decodeMoney, oneNote, LOOKS, MONEY_SPEC } from '../../web/core/money.js';

export function replay({ width: w, height: h, raw }, read = readFileSync) {
  const { slots, classes } = MONEY_SPEC;
  const bytes = read(raw);
  if (![w, h].every((n) => Number.isInteger(n) && n > 0) || bytes.length !== slots * (6 + classes) * 4) {
    throw Error('Invalid dimensions or dump size: ' + raw);
  }
  const data = new Float32Array(Uint8Array.from(bytes).buffer);
  if (!data.every(Number.isFinite)) throw Error('Non-finite model output: ' + raw);
  const frame = { w, h };
  const look = decodeMoney({ dets: data.subarray(0, slots * 6), probs: data.subarray(slots * 6) }, frame, { vetoed: true });
  return oneNote(Array(LOOKS).fill(look), frame);
}

export function measure({ frozenCommit, scenes }, decide = replay) {
  if (!/^[a-f0-9]{40}$/.test(frozenCommit) || !Array.isArray(scenes) || !scenes.length) throw Error('Need a frozen commit and scenes');
  const groups = {}, ids = new Set(), files = new Set();
  for (const scene of scenes) {
    const { id, raw, currency, source, notes, visible, recognizable, overlap } = scene;
    if (!id || !raw || ids.has(id) || files.has(raw)) throw Error('Missing or duplicate scene: ' + id);
    ids.add(id); files.add(raw);
    if (!['USD', 'ILS', 'mixed'].includes(currency) || !['real', 'made'].includes(source) ||
        !Number.isInteger(notes) || notes < 1) throw Error('Invalid scene: ' + id);
    if (notes > 1 && (!Number.isFinite(visible) || visible < 0 || visible > 100 ||
        typeof recognizable !== 'boolean' || typeof overlap !== 'boolean')) throw Error('Missing or invalid second-note annotation: ' + id);
    const result = decide(scene);
    const named = result.state === 'one';
    const g = groups[source + '/' + currency] ??= {
      single: { scenes: 0, unnamed: 0 }, eligible: { scenes: 0, overlapping: 0, falseSingles: 0 }, byVisibility: {}
    };
    if (notes === 1) {
      g.single.scenes++;
      if (!named) g.single.unnamed++;
      continue;
    }
    const band = visible < 25 ? '<25' : !recognizable ? 'unrecognizable' :
      visible < 50 ? '25-<50' : visible <= 75 ? '50-75' : '>75';
    const b = g.byVisibility[band] ??= { scenes: 0, namedOne: 0, uncertain: 0 };
    b.scenes++;
    if (named) { b.namedOne++; if (!result.sure) b.uncertain++; }
    if (visible >= 25 && recognizable) {
      g.eligible.scenes++;
      if (overlap) g.eligible.overlapping++;
      if (named) g.eligible.falseSingles++;
    }
  }
  return { frozenCommit, groups };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  console.log(JSON.stringify(measure(JSON.parse(readFileSync(process.argv[2], 'utf8'))), null, 2));
}
