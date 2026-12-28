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
	assert.match(retry, /- GH Pages build\n/);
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

test('several runners fetch the price page and one good answer is enough', () => {
	const price = sync.slice(sync.indexOf('\n  price:\n'), sync.indexOf('\n  sync:\n'));
	const commit = sync.slice(sync.indexOf('\n  sync:\n'));
	assert.match(price, /runner: \[1, 2, 3, 4, 5\]/);
	assert.match(price, /fail-fast: false/);
	// A blocked runner must not turn the whole run red: that would rerun a good
	// sync and send a failure mail.
	assert.match(price, /^ {4}continue-on-error: true$/m);
	assert.match(price, /^ {8}continue-on-error: true$/m);
	assert.match(price, /if: steps\.fetch\.outcome == 'success'/);
	assert.match(price, /contents: read/);
	assert.match(workflowStepScript(sync, 'Fetch the price page'), /yarn price price-table\.json/);

	// The attempt number keeps a rerun away from the files of an older attempt.
	assert.match(
		price,
		/name: price-table-\$\{\{ github\.run_attempt \}\}-\$\{\{ matrix\.runner \}\}/,
	);
	assert.match(commit, /pattern: price-table-\$\{\{ github\.run_attempt \}\}-\*/);
	assert.match(commit, /needs: price/);
	assert.match(commit, /if: \$\{\{ !cancelled\(\) \}\}/);
	assert.match(commit, /PRICE_TABLE_DIR: \$\{\{ runner\.temp \}\}\/price-tables/);
	assert.match(readRepoFile('package.json'), /"price": "tsx scripts\/fetch-price\.ts"/);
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

test('master deploys after a failed sync', () => {
	assert.match(master, /needs\.sync\.result == 'success' \|\| needs\.sync\.result == 'failure'/);
});

test('tap sync is started from outside, not by a GitHub schedule', () => {
	assert.match(tapSync, /^name: Tap sync$/m);
	assert.match(tapSync, /^ {2}workflow_dispatch:$/m);
	assert.match(tapSync, /types: \[sync-deploy\]/);
	assert.doesNotMatch(tapSync, /^\s*schedule:/m);
	assert.doesNotMatch(tapSync, /cron: '/);
});

test('tap sync starts the Pages build only for a new price date', () => {
	assert.match(sync, /value: \$\{\{ jobs\.sync\.outputs\.price_updated \}\}/);
	assert.match(sync, /price_updated: \$\{\{ steps\.commit\.outputs\.price_updated \}\}/);
	assert.match(sync, /price_date: \$\{\{ steps\.commit\.outputs\.price_date \}\}/);
	assert.match(tapSync, /PRICE_UPDATED: \$\{\{ needs\.sync\.outputs\.price_updated \}\}/);
	assert.match(tapSync, /PRICE_DATE: \$\{\{ needs\.sync\.outputs\.price_date \}\}/);
	assert.match(tapSync, /FEED_URL: \$\{\{ vars\.PUBLIC_APP_URL \}\}\/taps\/feed\.xml/);
	assert.match(readRepoFile('src/pages/taps/feed.xml.ts'), /<yml_catalog date="\$\{updatedAt\}">/);
	assert.match(tapSync, /actions: write/);
	assert.match(tapSync, /group: 'sync-taps'/);
	assert.match(tapSync, /cancel-in-progress: false/);
	assert.doesNotMatch(tapSync, /build-deploy\.yml|notify-omb\.yml/);

	const script = workflowStepScript(tapSync, 'Start the Pages build');
	assert.match(script, /gh workflow run ci-build\.yml --ref master/);
	assert.match(pagesBuild, /^ {2}workflow_dispatch:$/m);
});

test('supabase timer SQL runs the tap sync hourly at minute 0', () => {
	const sql = readRepoFile('supabase/ohmybeer-sync-cron.sql'); // pragma: allowlist secret
	assert.match(sql, /'ohmybeer-sync-deploy'/); // pragma: allowlist secret
	assert.match(sql, /'0 \* \* \* \*'/);
	assert.doesNotMatch(sql, /7,37/);
	assert.match(sql, /ohmybeer_actions_token/); // pragma: allowlist secret
	assert.match(sql, /actions\/workflows\/ci-sync\.yml\/dispatches/);
	assert.match(sql, /"ref":"master"/);
	assert.doesNotMatch(sql, /ghp_|github_pat_|ВСТАВЬТЕ_ТОКЕН/);
	assert.match(readRepoFile('docs/ci-cd.md'), /`0 \* \* \* \*`/);
	assert.match(readRepoFile('docs/ci-cd.md'), /vault\.create_secret/);
	assert.match(readRepoFile('docs/ci-cd.md'), /vault\.update_secret/);
});

test('build has no schedule and publishes master without syncing taps', () => {
	assert.match(pagesBuild, /^name: GH Pages build$/m);
	assert.doesNotMatch(pagesBuild, /^\s*schedule:/m);
	assert.doesNotMatch(pagesBuild, /cron: '/);
	assert.match(pagesBuild, /ref: master/);
	assert.doesNotMatch(pagesBuild, /sync-taps\.yml/);
	assert.match(pagesBuild, /notify-omb\.yml/);
	assert.match(pagesBuild, /group: 'pages'/);
});
