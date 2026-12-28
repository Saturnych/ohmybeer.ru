import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { loadPriceTable, savePriceTable } from '../../src/lib/price-table.ts';
import { tempDir } from './helpers.mjs';

const table = (updatedAt, beer) => ({ taps: [{ id: 0, tap: 1, raw: beer, beer }], updatedAt });

test('a saved price table is read back unchanged', () => {
	const dir = tempDir('price-table-');
	const saved = table('2026-12-27T16:17:00+03:00', 'District');
	savePriceTable(saved, join(dir, 'nested', 'price-1.json'));
	assert.deepEqual(loadPriceTable(join(dir, 'nested')), saved);
});

test('the newest price date wins when runners saw different pages', () => {
	const dir = tempDir('price-table-');
	savePriceTable(table('2026-12-27T16:17:00+03:00', 'new'), join(dir, 'price-1.json'));
	savePriceTable(table('2026-12-26T21:00:00+03:00', 'old'), join(dir, 'price-2.json'));
	assert.equal(loadPriceTable(dir)?.taps[0].beer, 'new');
});

test('empty, undated and broken tables are never used', () => {
	const dir = tempDir('price-table-');
	assert.throws(() => savePriceTable({ taps: [], updatedAt: 'x' }, join(dir, 'price-1.json')));
	assert.throws(() => savePriceTable(table('', 'beer'), join(dir, 'price-1.json')));
	writeFileSync(join(dir, 'price-2.json'), '{"taps":[],"updatedAt":"2026-12-27T16:17:00+03:00"}');
	writeFileSync(join(dir, 'price-3.json'), '{"taps":[{"id":0}]}');
	writeFileSync(join(dir, 'price-4.json'), 'not json');
	writeFileSync(join(dir, 'price-5.json'), 'null');
	assert.equal(loadPriceTable(dir), null);
});

test('no directory or no files means no table', () => {
	const dir = tempDir('price-table-');
	mkdirSync(join(dir, 'empty'));
	assert.equal(loadPriceTable(join(dir, 'empty')), null);
	assert.equal(loadPriceTable(join(dir, 'missing')), null);
	assert.equal(loadPriceTable(''), null);
});
