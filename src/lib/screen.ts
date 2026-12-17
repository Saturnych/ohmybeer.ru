export type ScreenTap = {
	tap: number;
	beer: string;
	brewery?: string;
	brewery_name?: string;
	beer_name?: string;
	beer_style?: string;
	style?: string;
	beer_abv?: number;
	beer_label?: string;
	price?: number;
};

export function tvGrid(count: number): { cols: number; rows: number } {
	const safe = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
	if (safe <= 1) return { cols: 1, rows: 1 };
	const steps: Array<[number, number, number]> = [
		[4, 2, 2],
		[6, 3, 2],
		[9, 3, 3],
		[12, 4, 3],
		[16, 4, 4],
		[20, 5, 4],
		[25, 5, 5],
		[30, 6, 5],
	];
	for (const [max, cols, rows] of steps) {
		if (safe <= max) return { cols, rows };
	}
	return { cols: 6, rows: Math.ceil(safe / 6) };
}

export function tapBreweryName(tap: ScreenTap): string {
	if (tap.brewery_name && tap.brewery_name.length < 20 && tap.brewery) return tap.brewery_name;
	if (tap.brewery) return tap.brewery;
	return '⟡';
}

export function tapBeerName(tap: ScreenTap): string {
	if (tap.beer_name && tap.beer_name.length < 30) return tap.beer_name;
	return tap.beer;
}

export function screenDetail(tap: ScreenTap): string {
	return tap.beer_style || tap.style || '';
}

export function abvLabel(abv: number | undefined): string | null {
	if (typeof abv !== 'number' || !Number.isFinite(abv) || abv <= 0) return null;
	return `${abv}%`;
}

/** Half-portion price, same rounding as the public tap list. */
export function halfPriceLabel(price: number | undefined): string {
	if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) return '>>';
	return `${Math.round(price / 2)} ₽`;
}

export function tapLabel(label: string | undefined): string | null {
	if (!label || !/^https?:\/\//.test(label)) return null;
	return label;
}
