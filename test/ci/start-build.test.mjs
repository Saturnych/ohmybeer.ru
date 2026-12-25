import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { readRepoFile, run, tempDir, workflowStepScript, writeExecutable } from './helpers.mjs';

const script = workflowStepScript(
	readRepoFile('.github/workflows/ci-sync.yml'),
	'Start the Pages build',
);
const OLD = '2026-12-23T21:00:00+03:00';
const NEW = '2026-12-25T12:30:00+03:00';
const feed = (date) =>
	`<?xml version="1.0" encoding="UTF-8"?>\n\t<yml_catalog date="${date}">\n\t\t<shop></shop>\n`;

function startBuild({ updated, date, published, ghFails = 0 }) {
	const dir = tempDir('start-build-');
	const bin = join(dir, 'bin');
	const log = join(dir, 'gh.log');
	mkdirSync(bin);
	writeFileSync(join(dir, 'feed.xml'), published === null ? '' : feed(published));
	writeFileSync(log, '');
	writeExecutable(
		join(bin, 'curl'),
		published === null ? '#!/bin/bash\nexit 22\n' : `#!/bin/bash\ncat "${join(dir, 'feed.xml')}"\n`,
	);
	writeExecutable(join(bin, 'sleep'), '#!/bin/bash\n');
	writeExecutable(
		join(bin, 'gh'),
		`#!/bin/bash\necho "$*" >> "${log}"\n[ "$(wc -l < "${log}")" -gt ${ghFails} ]\n`,
	);
	const path = join(dir, 'start.sh');
	writeFileSync(path, script);
	// Actions runs a plain run step with bash -e.
	const result = run('bash', ['-e', path], {
		allowFailure: true,
		env: {
			...process.env,
			PATH: `${bin}:${process.env.PATH}`,
			PRICE_UPDATED: updated,
			PRICE_DATE: date,
			FEED_URL: 'https://example.com/taps/feed.xml',
		},
	});
	assert.ok(existsSync(log));
	return { result, calls: readFileSync(log, 'utf8').split('\n').filter(Boolean) };
}

test('a new price date starts the build', () => {
	const { result, calls } = startBuild({ updated: 'true', date: NEW, published: OLD });
	assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
	assert.deepEqual(calls, ['workflow run ci-build.yml --ref master']);
});

test('a published price date does not start the build', () => {
	const { result, calls } = startBuild({ updated: 'false', date: OLD, published: OLD });
	assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
	assert.deepEqual(calls, []);
});

test('a price date that never got published starts the build again', () => {
	const { result, calls } = startBuild({ updated: 'false', date: NEW, published: OLD });
	assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
	assert.equal(calls.length, 1);
});

test('an unreadable feed or a missing date does not start the build', () => {
	for (const options of [
		{ updated: 'false', date: NEW, published: null },
		{ updated: '', date: '', published: OLD },
	]) {
		const { result, calls } = startBuild(options);
		assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
		assert.deepEqual(calls, []);
	}
});

test('the build start is tried three times, then the job fails', () => {
	const recovered = startBuild({ updated: 'true', date: NEW, published: OLD, ghFails: 2 });
	assert.equal(recovered.result.status, 0);
	assert.equal(recovered.calls.length, 3);

	const failed = startBuild({ updated: 'true', date: NEW, published: OLD, ghFails: 9 });
	assert.equal(failed.result.status, 1);
	assert.equal(failed.calls.length, 3);
});
