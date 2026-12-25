import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { matchesAnswer } from '../answer.mjs';

const { cases } = JSON.parse(readFileSync(new URL('../../testdata/expected.json', import.meta.url)));
test('every picture has a nonempty answer in each language', () => {
  for (const c of cases) for (const code of ['en', 'he']) {
    assert.ok(c[code].exact.trim(), c.file + ' ' + code);
  }
});
test('reject changed amounts, extra bills, totals and changed certainty', () => {
  const bill = 'I see a 20 dollar bill.';
  assert.ok(matchesAnswer(bill, bill));
  for (const changed of ['I see a 50 dollar bill.', bill + ' I see a 5 dollar bill.', bill + ' Total: 20.', 'I think I see a 20 dollar bill.']) {
    assert.equal(matchesAnswer(changed, bill), false, changed);
  }
  assert.equal(matchesAnswer('אני רואה שטר של 5 דולר. כדאי לבדוק שוב.', 'נראה לי שאני רואה שטר של 5 דולר. כדאי לבדוק שוב.'), false);
});
