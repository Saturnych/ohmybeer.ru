import { hashWithTextEncoder, isNumeric, parseExcelFiles } from './utils.ts';

export const PRICE_FILES = ['./src/data/rozliv.xlsx', './src/data/rozliv.xls'];

/** Site stores the liter price; UI shows half of it. */
export const SITE_PRICE_VOLUME_ML = 1000;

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

export type PriceSource = 'db' | 'excel' | 'none';

export const priceCandidates = (tap: PricedTap): string[] => {
	const beer = tap.beer ?? '';
	const brewery = tap.brewery ?? '';
	return [
		tap.raw,
		tap.name,
		brewery && beer ? `${brewery} - ${beer}` : '',
		brewery && beer ? `${brewery} ${beer}` : '',
		beer,
	];
};

export const lookupPrice = (tap: PricedTap, prices: Map<string, number>): number => {
	for (const candidate of priceCandidates(tap)) {
		const key = normalizeLabel(candidate);
		if (key && prices.has(key)) return prices.get(key) ?? 0;
	}
	return 0;
};

/** Convert a quoted price to the liter amount stored in taps.json. */
export const toSitePrice = (price: number, volumeMl: number | null | undefined): number => {
	if (!(price > 0)) return 0;
	const from = volumeMl && volumeMl > 0 ? volumeMl : SITE_PRICE_VOLUME_ML;
	if (from === SITE_PRICE_VOLUME_ML) return price;
	return Math.round((price * SITE_PRICE_VOLUME_ML) / from);
};

export const applyTapPrices = (
	taps: PricedTap[],
	primary: Map<string, number>,
	fallback: Map<string, number> = new Map(),
): PricedTap[] => {
	const unmatched: string[] = [];
	let fromDb = 0;
	let fromExcel = 0;
	const priced: PricedTap[] = taps.map((tap): PricedTap => {
		const beer = tap.beer ?? '';
		const brewery = tap.brewery ?? '';
		const hash = tap.hash || hashWithTextEncoder(`${brewery ? brewery + ' ' : ''}${beer}`);
		const dbPrice = lookupPrice(tap, primary);
		const excelPrice = dbPrice ? 0 : lookupPrice(tap, fallback);
		const price = dbPrice || excelPrice || 0;
		const source: PriceSource = dbPrice ? 'db' : excelPrice ? 'excel' : 'none';
		if (source === 'db') fromDb += 1;
		else if (source === 'excel') fromExcel += 1;
		else unmatched.push(String(tap.raw || tap.name || beer || tap.tap));
		return { ...tap, hash, price };
	});
	priced.sort((a, b) => Number(a.tap) - Number(b.tap));
	console.log(`Prices: ${fromDb} from DB, ${fromExcel} from Excel, ${unmatched.length} missing`);
	if (unmatched.length > 0) {
		console.log(`No price for ${unmatched.length} tap(s):`);
		for (const name of unmatched) console.log(`- ${name}`);
	}
	return priced;
};

export const applyExcelPrices = (
	taps: PricedTap[],
	prices: Map<string, number> = loadPriceMap(),
): PricedTap[] => applyTapPrices(taps, prices);
