import test from 'node:test';
import assert from 'node:assert/strict';
import { checkRelease } from '../../tools/check-release.mjs';

const repo = 'example/openeyes', main = 'refs/heads/main', tag = 'refs/tags/v1', sha = 'abc123';
const passed = { head_repository: { full_name: repo }, event: 'push', head_branch: 'main', head_sha: sha, status: 'completed', conclusion: 'success' };
function check(ref, runs, ancestor = sha) {
  const calls = [];
  checkRelease(repo, ref, sha, (url) => {
    calls.push(url);
    if (url === `repos/${repo}/compare/${sha}...main?per_page=1`) return { merge_base_commit: { sha: ancestor } };
    return { workflow_runs: url.includes('/android.yml/') ? runs : [passed] };
  });
  return calls;
}

test('release requires both push workflows on the exact commit', () => {
  const calls = check(main, [passed]);
  assert.equal(calls.length, 2);
  assert.match(calls[0], /web\.yml/);
  assert.match(calls[1], /android\.yml/);
  for (const url of calls) assert.ok(url.endsWith('?event=push&branch=main&head_sha=abc123&per_page=1'));
  assert.throws(() => check(main, []), /Android/);
  for (const change of [{ status: 'in_progress', conclusion: null }, { conclusion: 'failure' },
    { head_sha: 'other' }, { event: 'pull_request' }, { head_repository: { full_name: 'fork/openeyes' } },
    { head_branch: 'topic' }]) {
    assert.throws(() => check(main, [{ ...passed, ...change }, passed]), /Android/);
  }
  assert.throws(() => checkRelease(repo, main, sha, () => ({ workflow_runs: [] })), /Web and core/);
});

test('release rejects unrelated tags and topic branches', () => {
  assert.equal(check(tag, [passed]).length, 3);
  assert.throws(() => check(tag, [passed], 'other'), /not on main/);
  for (const ref of ['refs/heads/topic', 'refs/tags/latest']) assert.throws(() => check(ref, [passed]), /Choose main/);
});
