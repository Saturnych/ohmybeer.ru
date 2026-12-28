// CI only: fetch and parse the price page, save the taps for the sync job.
// Usage: yarn price <file.json>
import { getPriceTableData } from '../src/lib/price.ts';
import { savePriceTable } from '../src/lib/price-table.ts';

const file = process.argv[2];
if (!file) {
	console.error('Usage: yarn price <file.json>');
	process.exit(1);
}
if (!process.env.PRIVATE_PRICE_URL) {
	console.error('PRIVATE_PRICE_URL is required to fetch the price page');
	process.exit(1);
}

try {
	const table = await getPriceTableData();
	savePriceTable(table, file);
	console.log(`Fetched ${table.taps.length} taps. updatedAt=${table.updatedAt}`);
} catch (err) {
	console.error(err instanceof Error ? err.message : 'Price page was not saved');
	process.exit(1);
}
