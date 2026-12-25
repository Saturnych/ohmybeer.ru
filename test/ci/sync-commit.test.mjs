import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { git, initBareRemote, readRepoFile, run, tempDir, workflowStepScript } from './helpers.mjs';

const script = workflowStepScript(readRepoFile('.github/workflows/sync-taps.yml'), 'Commit tap data');

function runCommit(cwd, ref = 'refs/heads/master') {
	const scriptPath = join(cwd, 'commit-taps.sh');
	const outputPath = join(cwd, 'github-output');
	writeFileSync(scriptPath, script);
	writeFileSync(outputPath, '');
	const result = run('bash', ['--noprofile', '--norc', '-eo', 'pipefail', scriptPath], {
		cwd,
		allowFailure: true,
		env: {
			...process.env,
			GITHUB_REF: ref,
			GITHUB_OUTPUT: outputPath,
			GIT_CONFIG_GLOBAL: '/dev/null',
			GIT_CONFIG_SYSTEM: '/dev/null',
		},
	});
	return { result, output: readFileSync(outputPath, 'utf8') };
}

function cloneMaster(remote, dir) {
	run('git', ['clone', remote, dir]);
	git(dir, ['checkout', 'master']);
	return dir;
}

test('tap commit is skipped outside master', () => {
	const dir = tempDir('sync-skip-');
	const { remote } = initBareRemote(dir);
	const work = cloneMaster(remote, join(dir, 'work'));
	const before = git(work, ['rev-parse', 'HEAD']).stdout.trim();

	const { result, output } = runCommit(work, 'refs/heads/feature');
	assert.equal(result.status, 0, result.stderr);
	assert.match(result.stdout, /only commits on master/);
	assert.equal(git(work, ['rev-parse', 'HEAD']).stdout.trim(), before);
	assert.match(output, new RegExp(`sha=${before}`));
});

test('changed tap data is committed and pushed to master', () => {
	const dir = tempDir('sync-push-');
	const { remote } = initBareRemote(dir);
	const work = cloneMaster(remote, join(dir, 'work'));
	writeFileSync(join(work, 'src', 'data', 'taps.json'), 'fresh\n');

	const { result, output } = runCommit(work);
	assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
	const sha = git(work, ['rev-parse', 'HEAD']).stdout.trim();
	assert.match(output, new RegExp(`sha=${sha}`));
	assert.equal(git(work, ['log', '-1', '--pretty=%s']).stdout.trim(), 'Update tap list');

	const remoteSha = run('git', ['--git-dir', remote, 'rev-parse', 'master']).stdout.trim();
	assert.equal(remoteSha, sha);
});

test('unchanged tap data does not create a commit', () => {
	const dir = tempDir('sync-same-');
	const { remote } = initBareRemote(dir);
	const work = cloneMaster(remote, join(dir, 'work'));
	const before = git(work, ['rev-parse', 'HEAD']).stdout.trim();

	const { result } = runCommit(work);
	assert.equal(result.status, 0, result.stderr);
	assert.match(result.stdout, /Tap data unchanged/);
	assert.equal(git(work, ['rev-parse', 'HEAD']).stdout.trim(), before);
});

test('tap commit rebases when master moved on another file', () => {
	const dir = tempDir('sync-rebase-');
	const { remote, seed } = initBareRemote(dir);
	const work = cloneMaster(remote, join(dir, 'work'));
	writeFileSync(join(work, 'src', 'data', 'taps.json'), 'fresh\n');

	writeFileSync(join(seed, 'README'), 'moved\n');
	git(seed, ['commit', '-am', 'Update readme']);
	git(seed, ['push', 'origin', 'master']);

	const { result } = runCommit(work);
	assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
	assert.match(result.stdout, /rebasing the tap commit/);

	const remoteReadme = run('git', ['--git-dir', remote, 'show', 'master:README']).stdout;
	const remoteTaps = run('git', ['--git-dir', remote, 'show', 'master:src/data/taps.json']).stdout;
	assert.equal(remoteReadme, 'moved\n');
	assert.equal(remoteTaps, 'fresh\n');
});

test('tap commit stops when the same file changed on master', () => {
	const dir = tempDir('sync-conflict-');
	const { remote, seed } = initBareRemote(dir);
	const work = cloneMaster(remote, join(dir, 'work'));
	writeFileSync(join(work, 'src', 'data', 'taps.json'), 'local\n');

	writeFileSync(join(seed, 'src', 'data', 'taps.json'), 'remote\n');
	git(seed, ['commit', '-am', 'Update tap list']);
	git(seed, ['push', 'origin', 'master']);
	const remoteBefore = run('git', ['--git-dir', remote, 'rev-parse', 'master']).stdout.trim();

	const { result } = runCommit(work);
	assert.notEqual(result.status, 0);
	const remoteAfter = run('git', ['--git-dir', remote, 'rev-parse', 'master']).stdout.trim();
	assert.equal(remoteAfter, remoteBefore);
	assert.equal(run('git', ['--git-dir', remote, 'show', 'master:src/data/taps.json']).stdout, 'remote\n');
});

const tapsWithDate = (date, name = 'beer') => `${JSON.stringify([{ name, updatedAt: date }])}\n`;

function cloneWithDate(prefix, date) {
	const dir = tempDir(prefix);
	const { remote, seed } = initBareRemote(dir);
	writeFileSync(join(seed, 'src', 'data', 'taps.json'), tapsWithDate(date));
	git(seed, ['commit', '-am', 'Update tap list']);
	git(seed, ['push', 'origin', 'master']);
	return cloneMaster(remote, join(dir, 'work'));
}

test('a new price date asks for a build', () => {
	const work = cloneWithDate('sync-date-new-', '2026-12-23T21:00:00+03:00');
	writeFileSync(join(work, 'src', 'data', 'taps.json'), tapsWithDate('2026-12-25T12:30:00+03:00'));

	const { result, output } = runCommit(work);
	assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
	assert.match(output, /^price_updated=true$/m);
	assert.match(output, /^price_date=2026-12-25T12:30:00\+03:00$/m);
});

test('changed taps with the same price date are committed without a build', () => {
	const date = '2026-12-23T21:00:00+03:00';
	const work = cloneWithDate('sync-date-same-', date);
	writeFileSync(join(work, 'src', 'data', 'taps.json'), tapsWithDate(date, 'renamed beer'));

	const { result, output } = runCommit(work);
	assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
	assert.equal(git(work, ['log', '-1', '--pretty=%s']).stdout.trim(), 'Update tap list');
	assert.match(output, /^price_updated=false$/m);
});

test('unchanged taps do not ask for a build', () => {
	const work = cloneWithDate('sync-date-none-', '2026-12-23T21:00:00+03:00');

	const { result, output } = runCommit(work);
	assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
	assert.match(output, /^price_updated=false$/m);
});
