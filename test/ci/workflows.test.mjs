import assert from 'node:assert/strict';
import test from 'node:test';
import { readRepoFile, workflowStepScript } from './helpers.mjs';

const retry = readRepoFile('.github/workflows/retry-failed-pages.yml');
const sync = readRepoFile('.github/workflows/sync-taps.yml');
const master = readRepoFile('.github/workflows/ci-master.yml');
const tapSync = readRepoFile('.github/workflows/ci-sync.yml');
const pagesBuild = readRepoFile('.github/workflows/ci-build.yml');
const build = readRepoFile('.github/workflows/build-deploy.yml');
const e2e = readRepoFile('.github/test/e2e-tests.yml');

test('retry workflow reruns a failed Pages run up to three times', () => {
	assert.match(retry, /github\.event\.workflow_run\.conclusion == 'failure'/);
	assert.match(retry, /github\.event\.workflow_run\.run_attempt < 4/);
	assert.match(retry, /GH_REPO: \$\{\{ github\.repository \}\}/);
	assert.match(retry, /actions: write/);

	const script = workflowStepScript(retry, 'Re-run the workflow');
	assert.match(retry, /- Tap sync\n/);
	assert.match(retry, /Cron GH Pages build/);
	assert.match(script, /"\$WORKFLOW" = "Tap sync"/);
	assert.match(script, /sleep "\$\(\( \(ATTEMPT - 1\) \* 300 \)\)"/);
	assert.match(script, /skipping the rerun/);
	assert.match(script, /select\(\.name == "github-pages"\)/);
	assert.match(script, /gh api --method DELETE/);
	assert.match(script, /gh run rerun "\$RUN_ID"/);
	assert.doesNotMatch(script, /gh run rerun "\$RUN_ID" --failed/);
});

test('sync checks out the current master tip and rebases a rejected push', () => {
	assert.match(sync, /ref: \$\{\{ github\.ref_name == 'master' && 'master' \|\| github\.sha \}\}/);
	assert.match(sync, /fetch-depth: 0/);
	assert.match(sync, /node-version-file: \.nvmrc/);

	const script = workflowStepScript(sync, 'Commit tap data');
	assert.match(script, /git push origin HEAD:master/);
	assert.match(script, /git -c user\.name='github-actions\[bot\]' .* pull --rebase origin master/);
	assert.match(script, /Tap sync only commits on master/);
});

test('build and e2e take the Node version from .nvmrc', () => {
	const nvmrc = readRepoFile('.nvmrc').trim();
	assert.equal(nvmrc, '24.22.1');
	assert.match(readRepoFile('package.json'), /"node": ">=24\.22\.1"/);
	assert.match(build, /node-version-file: \.nvmrc/);
	assert.match(e2e, /node-version-file: \.nvmrc/);
	assert.doesNotMatch(sync, /node-version: /);
	assert.doesNotMatch(build, /node-version: /);
});

test('master deploys after a failed sync, tap sync deploys only after a successful one', () => {
	assert.match(master, /needs\.sync\.result == 'success' \|\| needs\.sync\.result == 'failure'/);
	assert.match(tapSync, /needs\.sync\.result == 'success'/);
	assert.doesNotMatch(tapSync, /needs\.sync\.result == 'failure'/);
	assert.match(tapSync, /github\.event_name == 'workflow_dispatch'/);
	assert.match(tapSync, /sync-taps\.yml/);
	assert.match(tapSync, /group: 'pages'/);
});

test('tap sync is started from outside, not by a GitHub schedule', () => {
	assert.match(tapSync, /^name: Tap sync$/m);
	assert.match(tapSync, /^ {2}workflow_dispatch:$/m);
	assert.match(tapSync, /types: \[sync-deploy\]/);
	assert.doesNotMatch(tapSync, /^\s*schedule:/m);
	assert.doesNotMatch(tapSync, /cron: '/);
});

test('build cron publishes master every two hours without syncing taps', () => {
	assert.match(pagesBuild, /cron: '0 \*\/2 \* \* \*'/);
	assert.match(pagesBuild, /ref: master/);
	assert.doesNotMatch(pagesBuild, /sync-taps\.yml/);
	assert.match(pagesBuild, /notify-omb\.yml/);
	assert.match(pagesBuild, /group: 'pages'/);
});
