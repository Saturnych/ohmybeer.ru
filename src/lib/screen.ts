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

/**
 * Place taps into a dense grid. After a numbering gap (e.g. 25 then 31–33),
 * keep the earlier taps left-aligned and pin the trailing group to the
 * right edge of the grid so empty cells sit in the middle of the last rows.
 */
export function tvSlots(
	taps: ScreenTap[],
	cols: number,
	rows: number,
): Array<ScreenTap | null> {
	const capacity = Math.max(0, cols * rows);
	const slots: Array<ScreenTap | null> = Array.from({ length: capacity }, () => null);
	const sorted = [...taps].sort((a, b) => Number(a.tap) - Number(b.tap));
	if (sorted.length === 0 || capacity === 0) return slots;

	let split = sorted.length;
	for (let i = sorted.length - 1; i >= 1; i--) {
		if (Number(sorted[i].tap) - Number(sorted[i - 1].tap) > 1) {
			split = i;
			break;
		}
	}

	const primary = sorted.slice(0, split);
	const trailing = sorted.slice(split);
	const reservedStart = Math.max(0, capacity - trailing.length);

	let next = 0;
	for (let i = 0; i < reservedStart && next < primary.length; i++) {
		slots[i] = primary[next++];
	}
	for (let i = 0; i < trailing.length; i++) {
		slots[reservedStart + i] = trailing[i];
	}
	return slots;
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

/**
 * TV beer titles: keep ":" glued to the preceding word (never alone on a line)
 * and allow a clean break after "+" in compound names.
 */
export function tvBeerDisplayName(name: string): string {
	return name
		.replace(/\s*:/g, ':')
		.replace(/:/g, '\u2060:')
		.replace(/:\s+/g, ':\u00A0')
		.replace(/\+/g, '+\u200B');
}

/**
 * Split "Name: hop list" so the TV can render the base name larger
 * and the hop enumeration after the colon smaller.
 */
export function tvBeerTitleParts(name: string): { main: string; rest: string | null } {
	const cleaned = name.replace(/\s*:/g, ':').trim();
	const idx = cleaned.indexOf(':');
	if (idx <= 0 || idx >= cleaned.length - 1) {
		return { main: tvBeerDisplayName(cleaned), rest: null };
	}
	const main = cleaned.slice(0, idx).trim();
	const hops = cleaned
		.slice(idx + 1)
		.trim()
		.replace(/\+/g, '+\u200B');
	if (!main || !hops) return { main: tvBeerDisplayName(cleaned), rest: null };
	return { main, rest: `:\u00A0${hops}` };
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
