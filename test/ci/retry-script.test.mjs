import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { readRepoFile, run, tempDir, workflowStepScript, writeExecutable } from './helpers.mjs';

const script = workflowStepScript(
	readRepoFile('.github/workflows/retry-failed-pages.yml'),
	'Re-run the workflow',
);

function runRetry({
	attempt = '1',
	runId = '100',
	latestId = '100',
	workflow = 'Master GH Pages workflow',
	latestName = workflow,
	artifacts = [],
} = {}) {
	const dir = tempDir('retry-script-');
	const bin = join(dir, 'bin');
	mkdirSync(bin);
	const log = join(dir, 'gh.log');
	const sleepLog = join(dir, 'sleep.log');
	writeFileSync(log, '');
	writeFileSync(sleepLog, '');
	writeFileSync(join(dir, 'runs.json'), JSON.stringify({
		workflow_runs: [
			{ id: Number(latestId), name: latestName },
			{ id: Number(runId), name: workflow },
			{ id: 1, name: 'Retry failed Pages workflow' },
		],
	}));
	writeFileSync(join(dir, 'artifacts.json'), JSON.stringify({
		artifacts: artifacts.map((id) => ({ id, name: 'github-pages' })),
	}));
	writeExecutable(join(bin, 'sleep'), `#!/usr/bin/env bash\necho "$1" >> "${sleepLog}"\n`);
	writeExecutable(join(bin, 'gh'), `#!/usr/bin/env bash
set -euo pipefail
printf '%s\\n' "$*" >> "${log}"
jq_filter=""
endpoint=""
method="GET"
while [ "$#" -gt 0 ]; do
  case "$1" in
    api) shift ;;
    --paginate) shift ;;
    --method) method="$2"; shift 2 ;;
    --jq) jq_filter="$2"; shift 2 ;;
    run)
      if [ "$2" = "rerun" ]; then
        echo "rerun $3" >> "${log}"
        exit 0
      fi
      shift
      ;;
    *)
      if [ -z "$endpoint" ]; then endpoint="$1"; fi
      shift
      ;;
  esac
done
if [ "$method" = "DELETE" ]; then
  exit 0
fi
payload="${join(dir, 'runs.json')}"
case "$endpoint" in
  *artifacts*) payload="${join(dir, 'artifacts.json')}" ;;
esac
if [ -n "$jq_filter" ]; then
  jq -r "$jq_filter" "$payload"
else
  cat "$payload"
fi
`);

	const scriptPath = join(dir, 'retry.sh');
	writeFileSync(scriptPath, script);
	const result = run('bash', ['--noprofile', '--norc', '-eo', 'pipefail', scriptPath], {
		cwd: dir,
		allowFailure: true,
		env: {
			...process.env,
			PATH: `${bin}:${process.env.PATH}`,
			GH_REPO: 'example/bar-site',
			RUN_ID: runId,
			ATTEMPT: attempt,
			WORKFLOW: workflow,
		},
	});
	return {
		result,
		log: readFileSync(log, 'utf8'),
		sleeps: readFileSync(sleepLog, 'utf8').trim().split('\n').filter(Boolean),
	};
}

test('first retry deletes leftover Pages artifacts and reruns the whole workflow', () => {
	const { result, log, sleeps } = runRetry({ artifacts: [11, 12] });
	assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
	assert.deepEqual(sleeps, ['0']);
	assert.match(log, /--method DELETE repos\/example\/bar-site\/actions\/artifacts\/11/);
	assert.match(log, /--method DELETE repos\/example\/bar-site\/actions\/artifacts\/12/);
	assert.match(log, /rerun 100/);
	assert.doesNotMatch(log, /--failed/);
});

test('retry waits longer on later attempts', () => {
	const second = runRetry({ attempt: '2' });
	const third = runRetry({ attempt: '3' });
	assert.equal(second.result.status, 0, second.result.stderr);
	assert.equal(third.result.status, 0, third.result.stderr);
	assert.deepEqual(second.sleeps, ['300']);
	assert.deepEqual(third.sleeps, ['600']);
});

test('retry skips when a newer cron or master run already exists', () => {
	const { result, log } = runRetry({ runId: '100', latestId: '200', artifacts: [11] });
	assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
	assert.match(result.stdout, /Run 200 is newer, skipping the rerun/);
	assert.doesNotMatch(log, /DELETE/);
	assert.doesNotMatch(log, /rerun /);
});

test('a newer tap sync does not skip a failed master deploy', () => {
	const { result, log } = runRetry({
		runId: '100',
		latestId: '200',
		workflow: 'Master GH Pages workflow',
		latestName: 'Cron tap sync',
	});
	assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
	assert.match(log, /rerun 100/);
});

test('a newer tap sync skips a failed tap sync retry', () => {
	const { result, log } = runRetry({
		runId: '100',
		latestId: '200',
		workflow: 'Cron tap sync',
		latestName: 'Cron tap sync',
	});
	assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
	assert.match(result.stdout, /Run 200 is newer, skipping the rerun/);
	assert.doesNotMatch(log, /rerun /);
});

test('a newer master deploy does not skip a failed tap sync', () => {
	const { result, log } = runRetry({
		runId: '100',
		latestId: '200',
		workflow: 'Cron tap sync',
		latestName: 'Master GH Pages workflow',
	});
	assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
	assert.match(log, /rerun 100/);
});
