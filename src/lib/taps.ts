import { getCollection } from 'astro:content';

export type TapRecord = {
	id: string;
	tap: number;
	beer: string;
	updatedAt: string;
	beer_slug?: string;
	price?: number;
	brewery?: string;
	brewery_name?: string;
	beer_name?: string;
	beer_style?: string;
	style?: string;
	[key: string]: unknown;
};

let cache: { key: string; map: Map<string, TapRecord> } | undefined;

export const tapsByBeerSlug = async (): Promise<Map<string, TapRecord>> => {
	const items = await getCollection('taps');
	const key = items
		.map(
			(item) =>
				`${item.id}:${item.data.beer_slug ?? ''}:${item.data.price ?? ''}:${item.data.updatedAt}`,
		)
		.join('|');
	if (cache?.key === key) return cache.map;

	const map = new Map<string, TapRecord>();
	for (const item of items) {
		const tap = { ...item.data, id: item.id } as TapRecord;
		if (tap.beer_slug) map.set(tap.beer_slug, tap);
	}
	cache = { key, map };
	return map;
};
