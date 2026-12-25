import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export function checkRelease(repo, ref, sha, api) {
  if (ref.startsWith('refs/tags/v')) {
    // Compare the tagged commit against main. It must be an ancestor or the tip.
    const comparison = api(`repos/${repo}/compare/${sha}...main?per_page=1`);
    if (comparison.merge_base_commit?.sha !== sha) throw Error(`${sha} is not on main`);
  } else if (ref !== 'refs/heads/main') {
    throw Error('Choose main or a v* tag to publish.');
  }
  for (const [file, name] of [['web.yml', 'Web and core'], ['android.yml', 'Android']]) {
    // A tag push starts Web again. Look only at the main push for this commit.
    const url = `repos/${repo}/actions/workflows/${file}/runs?event=push&branch=main&head_sha=${sha}&per_page=1`;
    const run = api(url).workflow_runs[0];
    if (!run || run.event !== 'push' || run.head_branch !== 'main' ||
        run.head_sha !== sha || run.head_repository?.full_name !== repo) {
      throw Error(`${name}: no matching main push for ${sha} in ${repo}`);
    }
    if (run.status !== 'completed' || run.conclusion !== 'success') {
      throw Error(`${name} did not pass on ${sha} (${run.conclusion || run.status}). See ${run.html_url}`);
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { GITHUB_REPOSITORY, GITHUB_REF, GITHUB_SHA } = process.env;
  try {
    checkRelease(GITHUB_REPOSITORY, GITHUB_REF, GITHUB_SHA, (url) =>
      JSON.parse(execFileSync('gh', ['api', url], { encoding: 'utf8' })));
  } catch (error) {
    console.error('::error::Cannot publish. ' + error.message);
    process.exitCode = 1;
  }
}
