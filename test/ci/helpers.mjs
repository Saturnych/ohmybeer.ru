import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, chmodSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const repoRoot = new URL('../..', import.meta.url).pathname;

export function readRepoFile(relativePath) {
	return readFileSync(join(repoRoot, relativePath), 'utf8');
}

export function workflowStepScript(source, stepName) {
	const lines = source.split('\n');
	const start = lines.findIndex((line) => line.trim() === `- name: ${stepName}`);
	if (start < 0) throw new Error(`step not found: ${stepName}`);

	let runIndex = -1;
	for (let i = start + 1; i < lines.length; i += 1) {
		if (/^\s*- name: /.test(lines[i])) break;
		if (lines[i].trim() === 'run: |') {
			runIndex = i;
			break;
		}
	}
	if (runIndex < 0) throw new Error(`run block not found: ${stepName}`);

	const runIndent = lines[runIndex].match(/^\s*/)[0].length;
	const script = [];
	for (let i = runIndex + 1; i < lines.length; i += 1) {
		const line = lines[i];
		if (line.trim() === '') {
			script.push('');
			continue;
		}
		const indent = line.match(/^\s*/)[0].length;
		if (indent <= runIndent) break;
		script.push(line.slice(runIndent + 2));
	}
	return `${script.join('\n').replace(/\n+$/, '')}\n`;
}

export function tempDir(prefix) {
	return mkdtempSync(join(tmpdir(), prefix));
}

export function run(command, args, options = {}) {
	const result = spawnSync(command, args, {
		encoding: 'utf8',
		...options,
	});
	if (result.status !== 0 && !options.allowFailure) {
		throw new Error(
			`${command} ${args.join(' ')} failed (${result.status})\n${result.stdout}\n${result.stderr}`,
		);
	}
	return result;
}

export function writeExecutable(path, contents) {
	writeFileSync(path, contents);
	chmodSync(path, 0o755);
}

export function git(cwd, args) {
	return run('git', args, {
		cwd,
		env: {
			...process.env,
			GIT_CONFIG_GLOBAL: '/dev/null',
			GIT_CONFIG_SYSTEM: '/dev/null',
			GIT_AUTHOR_NAME: 'test',
			GIT_AUTHOR_EMAIL: 'test@example.com',
			GIT_COMMITTER_NAME: 'test',
			GIT_COMMITTER_EMAIL: 'test@example.com',
		},
	});
}

export function initBareRemote(dir) {
	mkdirSync(dir, { recursive: true });
	const remote = join(dir, 'remote.git');
	const seed = join(dir, 'seed');
	run('git', ['init', '--bare', remote]);
	run('git', ['clone', remote, seed]);
	git(seed, ['checkout', '-B', 'master']);
	writeFileSync(join(seed, 'README'), 'base\n');
	mkdirSync(join(seed, 'src', 'data'), { recursive: true });
	writeFileSync(join(seed, 'src', 'data', 'taps.json'), 'base\n');
	git(seed, ['add', 'README', 'src/data/taps.json']);
	git(seed, ['commit', '-m', 'base']);
	git(seed, ['push', '-u', 'origin', 'master']);
	return { remote, seed };
}
