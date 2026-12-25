import { matchesAnswer } from './answer.mjs';
import { fileURLToPath } from 'node:url';
// The heart of the project's quality: fixed pictures, and what must be said.
//   node tests/images.mjs [filter] [--report file.md]
import { readFileSync, writeFileSync } from 'node:fs'; import { run, load } from './host.mjs';
const args = process.argv.slice(2), rep = args.indexOf('--report'), out = rep >= 0 ? args.splice(rep, 2)[1] : null, filter = args[0];
const shard = (process.env.SHARD || '1/1').split('/').map(Number), dir = fileURLToPath(new URL('../testdata/', import.meta.url));
const { cases, today } = JSON.parse(readFileSync(dir + 'expected.json')); let bad = 0; const rows = [];
const list = cases.filter((c) => !filter || (c.file + c.mode).includes(filter)).filter((_, i) => i % shard[1] === shard[0] - 1);
for (const c of list) {
  const img = await load(dir + c.file);
  for (const code of ['en', 'he']) {
    const r = await run(img, c.mode, code, { ticks: c.ticks || 3, target: c.target, opts: { today: new Date(today) } }), said = r.said.join(' '), e = c[code], low = said.toLowerCase();
    const miss = (e.contains || []).filter((x) => !low.includes(x.toLowerCase())), extra = (e.never || []).filter((x) => low.includes(x.toLowerCase())), ok = matchesAnswer(said, e.exact) && !miss.length && !extra.length; if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${c.file} ${c.mode} ${code}: ${said}${ok ? '' : '\n     expected: ' + e.exact}${miss.length ? '\n     missing: ' + miss.join(' | ') : ''}${extra.length ? '\n     must not say: ' + extra.join(' | ') : ''}`); rows.push({ ...c, code, said, ok });
  }
}
if (out) writeFileSync(out, '| Picture | Mode | Language | Spoken |\n|---|---|---|---|\n' + rows.map((r) => `| ${r.file.replace('images/', '')}${r.synthetic ? ' (synthetic)' : ''} | ${r.mode}${r.target ? ' ' + r.target : ''} | ${r.code} | ${r.said.replace(/\|/g, '/')} |`).join('\n') + '\n');
console.log(`${rows.length - bad} of ${rows.length} passed`); process.exit(bad ? 1 : 0);
