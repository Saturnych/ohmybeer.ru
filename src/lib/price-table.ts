import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { TableData } from './cheerio.ts';

const usable = (table: Partial<TableData> | null): table is TableData =>
	Array.isArray(table?.taps) &&
	table.taps.length > 0 &&
	typeof table.updatedAt === 'string' &&
	table.updatedAt.length > 0;

/** Write the parsed price page, so that another CI job can sync from it. */
export const savePriceTable = (table: TableData, file: string): void => {
	if (!usable(table)) throw new Error('Price page returned no taps or no update date');
	mkdirSync(dirname(file), { recursive: true });
	writeFileSync(file, JSON.stringify(table));
};

/** Newest usable table among the JSON files of a directory, or null. */
export const loadPriceTable = (dir: string): TableData | null => {
	if (!dir || !existsSync(dir)) return null;
	const tables: TableData[] = [];
	for (const name of readdirSync(dir).filter((file) => file.endsWith('.json'))) {
		try {
			const table = JSON.parse(readFileSync(join(dir, name), 'utf8'));
			if (usable(table)) tables.push(table);
			else console.error(`${name}: no taps or no update date, skipped`);
		} catch {
			console.error(`${name}: not a price table, skipped`);
		}
	}
	// updatedAt is always Moscow ISO, so the strings sort by time.
	return tables.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null;
};
