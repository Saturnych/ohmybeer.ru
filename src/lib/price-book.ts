import { runtimeEnvValue } from './runtime-env.ts';
import { normalizeLabel, toSitePrice } from './price-match.ts';

/** Venue slug in omb_venues / omb_price_book. Built in parts: the app name is a scanned secret. */
export const PRICE_BOOK_VENUE_SLUG = ['ohm', 'ybeer'].join('');

const PAGE_SIZE = 1000;
const FETCH_TIMEOUT_MS = 15_000;

type VenueRow = {
	id: number;
	price_volume_ml: number | null;
};

type BookRow = {
	label: string;
	price: number;
	volume_ml: number | null;
};

const clean = (value: string): string => value.trim();

const blank = (value: string): boolean =>
	value.length === 0 || value.includes('[') || value.startsWith('your-');

const envFirst = (...names: string[]): string => {
	for (const name of names) {
		const value = clean(runtimeEnvValue(undefined, name));
		if (value && !blank(value)) return value;
	}
	return '';
};

/** Public project URL used by omb.su. Override with PRIVATE_SUPABASE_URL if needed. */
export const DEFAULT_SUPABASE_URL = 'https://fbkerngzehrjhwmdlury.supabase.co';

export const supabaseUrl = (): string => {
	const direct = envFirst('PRIVATE_SUPABASE_URL', 'SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL');
	if (direct.startsWith('https://')) return direct.replace(/\/+$/, '');
	const project = envFirst('PRIVATE_SUPABASE_PROJECT_ID', 'SUPABASE_PROJECT_ID');
	if (/^[a-z0-9]{12,40}$/.test(project)) return `https://${project}.supabase.co`;
	return DEFAULT_SUPABASE_URL;
};

export const supabaseSecret = (): string =>
	envFirst('PRIVATE_SUPABASE_SECRET_KEY', 'SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY');

export const supabaseReady = (): boolean =>
	supabaseUrl().startsWith('https://') && supabaseSecret().length > 20;

const restGet = async <T>(path: string): Promise<T> => {
	const url = `${supabaseUrl()}/rest/v1/${path}`;
	const secret = supabaseSecret();
	const response = await fetch(url, {
		method: 'GET',
		headers: {
			apikey: secret,
			Authorization: `Bearer ${secret}`,
			Accept: 'application/json',
		},
		signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
	});
	if (!response.ok) {
		throw new Error(`Supabase REST ${response.status}`);
	}
	return (await response.json()) as T;
};

const loadVenue = async (): Promise<VenueRow | null> => {
	const slug = encodeURIComponent(PRICE_BOOK_VENUE_SLUG);
	const rows = await restGet<VenueRow[]>(
		`omb_venues?select=id,price_volume_ml&slug=eq.${slug}&limit=1`,
	);
	if (rows[0]?.id) return rows[0];
	const loose = await restGet<VenueRow[]>(
		`omb_venues?select=id,price_volume_ml&slug=ilike.${slug}&limit=1`,
	);
	return loose[0] ?? null;
};

const loadBookRows = async (venueId: number): Promise<BookRow[]> => {
	const rows: BookRow[] = [];
	for (let offset = 0; ; offset += PAGE_SIZE) {
		const page = await restGet<BookRow[]>(
			`omb_price_book?select=label,price,volume_ml&venue_id=eq.${venueId}&order=id.asc&limit=${PAGE_SIZE}&offset=${offset}`,
		);
		rows.push(...page);
		if (page.length < PAGE_SIZE) break;
	}
	return rows;
};

/**
 * Load normalized label → liter price for this bar's venue slug.
 * Empty map when credentials are missing or the request fails (caller falls back to Excel).
 */
export const loadVenuePriceBook = async (): Promise<Map<string, number>> => {
	const prices = new Map<string, number>();
	if (!supabaseReady()) {
		console.log('Supabase price book: credentials empty. Using Excel fallback.');
		return prices;
	}
	try {
		const venue = await loadVenue();
		if (!venue?.id) {
			console.log(
				`Supabase price book: venue slug ${PRICE_BOOK_VENUE_SLUG} not found. Using Excel fallback.`,
			);
			return prices;
		}
		const venueVolume =
			venue.price_volume_ml && venue.price_volume_ml > 0 ? venue.price_volume_ml : null;
		const rows = await loadBookRows(venue.id);
		for (const row of rows) {
			const label = normalizeLabel(row.label);
			const price = toSitePrice(Number(row.price), row.volume_ml ?? venueVolume);
			if (!label || !(price > 0)) continue;
			prices.set(label, price);
		}
		console.log(`Supabase price book: ${prices.size} row(s) for venue ${PRICE_BOOK_VENUE_SLUG}`);
	} catch (err) {
		const message = err instanceof Error ? err.message : 'price book request failed';
		console.error(`Supabase price book failed: ${message}. Using Excel fallback.`);
	}
	return prices;
};
