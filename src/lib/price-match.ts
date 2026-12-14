import { hashWithTextEncoder, isNumeric, parseExcelFiles } from './utils.ts';

export const PRICE_FILES = ['./src/data/rozliv.xlsx', './src/data/rozliv.xls'];

export const normalizeLabel = (value: unknown): string =>
	String(value ?? '')
		.replace(/["«»]/g, '')
		.replace(/\s+/g, ' ')
		.trim()
		.toLowerCase();

export const loadPriceMap = (filenames: string[] = PRICE_FILES): Map<string, number> => {
	const workbook = parseExcelFiles(filenames);
	const rows = workbook?.[0]?.data ?? [];
	const prices = new Map<string, number>();
	for (const row of rows) {
		if (!Array.isArray(row) || typeof row[0] !== 'string') continue;
		const label = normalizeLabel(row[0]);
		if (!label) continue;
		const last = row.length - 1;
		const cell = row[last];
		if (last > 0 && isNumeric(String(cell))) {
			const price = Number(cell);
			if (price > 0) prices.set(label, price);
		}
	}
	return prices;
};

export type PricedTap = Record<string, any>;

export const applyExcelPrices = (
	taps: PricedTap[],
	prices: Map<string, number> = loadPriceMap(),
): PricedTap[] => {
	const unmatched: string[] = [];
	const priced: PricedTap[] = taps.map((tap): PricedTap => {
		const beer = tap.beer ?? '';
		const brewery = tap.brewery ?? '';
		const hash =
			tap.hash || hashWithTextEncoder(`${brewery ? brewery + ' ' : ''}${beer}`);
		const candidates = [
			tap.raw,
			tap.name,
			brewery && beer ? `${brewery} - ${beer}` : '',
			brewery && beer ? `${brewery} ${beer}` : '',
		];
		let price = 0;
		for (const candidate of candidates) {
			const key = normalizeLabel(candidate);
			if (key && prices.has(key)) {
				price = prices.get(key) ?? 0;
				break;
			}
		}
		if (!price) unmatched.push(String(tap.raw || tap.name || beer || tap.tap));
		return { ...tap, hash, price };
	});
	priced.sort((a, b) => Number(a.tap) - Number(b.tap));
	if (unmatched.length > 0) {
		console.log(`No Excel price for ${unmatched.length} tap(s):`);
		for (const name of unmatched) console.log(`- ${name}`);
	}
	return priced;
};
