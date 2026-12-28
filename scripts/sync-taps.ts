import { config } from 'dotenv';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { chdir } from 'node:process';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
chdir(root);

// Shell and CI variables stay. .env.local fills the gaps, then .env.
const envFiles = ['.env.local', '.env'];
for (const file of envFiles) {
	const path = resolve(root, file);
	if (!existsSync(path)) {
		console.log(`${file}: not found`);
		continue;
	}
	const result = config({ path, quiet: true });
	if (result.error) {
		console.error(`${file}: ${result.error.message}`);
		process.exit(1);
	}
	console.log(`${file}: loaded`);
}

const syncEnvKeys = [
	'PRIVATE_PRICE_URL',
	'PRIVATE_PRICE_TITLE',
	'PUBLIC_APP_NAME',
	'PUBLIC_APP_DOMAIN',
	'PUBLIC_APP_URL',
	'PUBLIC_UNTAPPD_API_URL',
	'PUBLIC_UNTAPPD_OAUTH_URL',
	'PUBLIC_UNTAPPD_REDIRECT_URL',
	'PUBLIC_UNTAPPD_CLIENT_ID',
	'PRIVATE_UNTAPPD_AUTH_URL',
	'PRIVATE_UNTAPPD_CLIENT_ID',
	'PRIVATE_UNTAPPD_CLIENT_SECRET',
	'PRIVATE_UNTAPPD_ACCESS_TOKEN',
	'PRIVATE_SUPABASE_URL',
	'PRIVATE_SUPABASE_SECRET_KEY',
	'SUPABASE_URL',
	'SUPABASE_SECRET_KEY',
];
console.log('Sync environment:');
for (const key of syncEnvKeys) {
	const value = process.env[key];
	console.log(`- ${key}: ${value && value.trim().length > 0 ? 'set' : 'empty'}`);
}

const { getPriceTableData } = await import('../src/lib/price.ts');
const { loadPriceTable } = await import('../src/lib/price-table.ts');
const { applyTapPrices, loadPriceMap } = await import('../src/lib/price-match.ts');
const { loadVenuePriceBook } = await import('../src/lib/price-book.ts');
const { searchTaps } = await import('../src/lib/search.ts');
const { saveJsonFile } = await import('../src/lib/utils.ts');

const priceUrl = process.env.PRIVATE_PRICE_URL || '';
// In CI other runners have already fetched the page (see sync-taps.yml).
// Without their files this process fetches it itself.
const priceTable = loadPriceTable(process.env.PRICE_TABLE_DIR || '');
console.log(priceTable ? 'Price page: from PRICE_TABLE_DIR' : 'Price page: fetching here');
const { taps: fetched, updatedAt } = priceTable ?? (await getPriceTableData());

if (!fetched?.length) {
	if (!priceUrl) {
		console.log('PRIVATE_PRICE_URL is not set. Leaving src/data unchanged.');
		process.exit(0);
	}
	console.error('Price page returned no taps. Leaving src/data unchanged.');
	process.exit(1);
}

if (!updatedAt) {
	console.error('Price page returned no update date. Leaving src/data unchanged.');
	process.exit(1);
}

const stampUpdatedAt = <T extends Record<string, unknown>>(rows: T[]): T[] =>
	rows.map((row) => ({ ...row, updatedAt }));

const { taps: enriched } = await searchTaps(fetched);
const taps = stampUpdatedAt(enriched?.length ? enriched : fetched);
if (!saveJsonFile(taps, './src/data/search.json')) {
	console.error('Failed to write src/data/search.json');
	process.exit(1);
}

const bookPrices = await loadVenuePriceBook();
const excelPrices = loadPriceMap();
const priced = stampUpdatedAt(applyTapPrices(taps, bookPrices, excelPrices));
if (!priced.length) {
	console.error('Tap list is empty after enrichment. Leaving src/data/taps.json unchanged.');
	process.exit(1);
}
if (!saveJsonFile(priced, './src/data/taps.json')) {
	console.error('Failed to write src/data/taps.json');
	process.exit(1);
}

console.log(`Synced ${priced.length} taps. updatedAt=${updatedAt}`);
