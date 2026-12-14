import { chdir } from 'node:process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getPriceTableData } from '../src/lib/price.ts';
import { applyExcelPrices } from '../src/lib/price-match.ts';
import { searchTaps } from '../src/lib/search.ts';
import { saveJsonFile } from '../src/lib/utils.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
chdir(root);

const priceUrl = process.env.PRIVATE_PRICE_URL || '';
const { taps: fetched } = await getPriceTableData();

if (!fetched?.length) {
	if (!priceUrl) {
		console.log('PRIVATE_PRICE_URL is not set. Leaving src/data unchanged.');
		process.exit(0);
	}
	console.error('Price page returned no taps. Leaving src/data unchanged.');
	process.exit(1);
}

const { taps: enriched } = await searchTaps(fetched);
const taps = enriched?.length ? enriched : fetched;
if (!saveJsonFile(taps, './src/data/search.json')) {
	console.error('Failed to write src/data/search.json');
	process.exit(1);
}

const priced = applyExcelPrices(taps);
if (!priced.length) {
	console.error('Tap list is empty after enrichment. Leaving src/data/taps.json unchanged.');
	process.exit(1);
}
if (!saveJsonFile(priced, './src/data/taps.json')) {
	console.error('Failed to write src/data/taps.json');
	process.exit(1);
}

console.log(`Synced ${priced.length} taps. updatedAt=${priced[0]?.updatedAt ?? ''}`);
