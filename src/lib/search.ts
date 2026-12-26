import micromatch from 'micromatch';
import { untappdApiCall } from './untappd.ts';
import { fileExists, hashWithTextEncoder, parseJson, readFileSync, saveJsonFile } from './utils.ts';

export const searchBeer = async (searchstring: string): Promise<Record<string, any>> => {
	const qstring: string = encodeURI(`q=${searchstring}`);
	let result = await untappdApiCall('search/beer', qstring);
	const meta = result?.meta as { code?: number } | undefined;
	if (meta?.code !== 200) result = await untappdApiCall('search/beer', qstring, true);
	return Object.assign({ beers: {}, now: Date.now(), meta: result?.meta }, result?.response);
};

export const normalizeBeerName = (value: string): string =>
	value.trim().toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ');

const editDistance = (left: string, right: string): number => {
	const rows = left.length + 1;
	const cols = right.length + 1;
	const distances = Array.from({ length: rows }, () => new Array<number>(cols).fill(0));
	for (let i = 0; i < rows; i++) distances[i][0] = i;
	for (let j = 0; j < cols; j++) distances[0][j] = j;
	for (let i = 1; i < rows; i++) {
		for (let j = 1; j < cols; j++) {
			const cost = left[i - 1] === right[j - 1] ? 0 : 1;
			distances[i][j] = Math.min(
				distances[i - 1][j] + 1,
				distances[i][j - 1] + 1,
				distances[i - 1][j - 1] + cost,
			);
		}
	}
	return distances[left.length][right.length];
};

// Untappd titles sometimes differ from the tap list by a letter or two.
const beerNameClose = (tapBeer: string, foundBeer: string): boolean => {
	const tap = normalizeBeerName(tapBeer);
	const found = normalizeBeerName(foundBeer);
	if (tap.length < 8 || found.length < 8) return false;
	if (Math.abs(tap.length - found.length) > 2) return false;
	return editDistance(tap, found) <= 2;
};

const beerNameMatches = (tapBeer: string, foundBeer: string): boolean =>
	micromatch.isMatch(normalizeBeerName(foundBeer), `${normalizeBeerName(tapBeer)}*`);

// The tap list can omit a batch suffix that Untappd keeps, as in
// "Кружечка под Елочкой 2027" and "Кружечка Под Ёлочкой IPA №8/2027".
export const beerNameFitsTap = (tapBeer: string, foundBeer: string): boolean => {
	if (beerNameMatches(tapBeer, foundBeer)) return true;
	const tap = normalizeBeerName(tapBeer);
	const found = normalizeBeerName(foundBeer);
	const year = tap.match(/\b(20\d{2})\b/)?.[1];
	if (!year || !found.includes(year)) return false;
	const stem = tap.replace(year, '').replace(/\s+/g, ' ').trim();
	return stem.length >= 8 && found.startsWith(stem);
};

export const breweryNameMatches = (tap: Record<string, any>, breweryName: string): boolean => {
	if (!(tap.brewery?.length > 0)) return !tap.brewery;
	const tapName = normalizeBeerName(tap.brewery).replace(/,/g, '');
	const found = normalizeBeerName(breweryName).replace(/,/g, '');
	if (micromatch.isMatch(found, `${tapName}*`)) return true;
	// A collaboration is stored as "Saliwa Oh, My Beer!", while Untappd keeps "SALIWA".
	return found.length >= 4 && tapName.startsWith(`${found} `);
};

export const searchTap = async (tap: Record<string, any>): Promise<Record<string, any>> => {
	let beer: Record<string, any> | null = null;
	let brewery: Record<string, any> | null = null;
	const searchstring: string = `${tap.brewery ? tap.brewery + ' ' : ''}${tap.beer}`;
	const searchstringHash: string = hashWithTextEncoder(searchstring);

	const beerContent = readFileSync(`./src/data/beers_hash/${searchstringHash}.json`);
	beer = beerContent ? (parseJson(beerContent) as Record<string, any> | null) : null;
	if (beer?.brewery) {
		const breweryContent = readFileSync(`./src/data/breweries/${beer.brewery}.json`);
		brewery = breweryContent ? (parseJson(breweryContent) as Record<string, any> | null) : null;
	}

	if (!beer || !brewery) {
		const searchResult: Record<string, any> = await searchBeer(searchstring);
		let { beers, term, parsed_term, found = 0 } = searchResult;
		if (found < 1) {
			const searched = await searchBeer(tap.beer);
			if (searched.found) {
				beers = searched.beers;
				found = searched.found;
				term = searched.term;
				parsed_term = searched.parsed_term;
			}
		}
		if (found > 0 && Array.isArray(beers?.items)) {
			let matchedIndex = -1;
			for (let ind = 0; ind < beers.items.length; ind++) {
				const breweryMatches = breweryNameMatches(tap, beers.items[ind].brewery.brewery_name);
				if (breweryMatches && beerNameFitsTap(tap.beer, beers.items[ind].beer.beer_name)) {
					matchedIndex = ind;
					break;
				}
			}
			if (matchedIndex < 0) {
				const closeMatches: number[] = [];
				for (let ind = 0; ind < beers.items.length; ind++) {
					const breweryMatches = breweryNameMatches(tap, beers.items[ind].brewery.brewery_name);
					if (breweryMatches && beerNameClose(tap.beer, beers.items[ind].beer.beer_name)) {
						closeMatches.push(ind);
					}
				}
				if (closeMatches.length === 1) matchedIndex = closeMatches[0];
			}
			if (matchedIndex >= 0) {
				beer = beers.items[matchedIndex].beer;
				beer!.checkin_count = beers.items[matchedIndex].checkin_count;
				beer!.id = beer!.beer_slug;
				brewery = beers.items[matchedIndex].brewery;
				brewery!.id = brewery!.brewery_slug;
				beer!.brewery = brewery!.id;
				beer!.term = term;
				beer!.parsed_term = parsed_term;
				beer!.hash = searchstringHash;
				const beerHashFile = `./src/data/beers_hash/${searchstringHash}.json`;
				if (!fileExists(beerHashFile)) saveJsonFile(beer!, beerHashFile);
				const beerFile = `./src/data/beers/${beer!.id}.json`;
				if (!fileExists(beerFile)) saveJsonFile(beer!, beerFile);
				const breweryFile = `./src/data/breweries/${brewery!.id}.json`;
				if (!fileExists(breweryFile)) saveJsonFile(brewery!, breweryFile);
			}
		}
	}

	return { beer, brewery };
};

export type SearchTapsResult = {
	results: Array<{ beer: Record<string, any>; brewery: Record<string, any> }>;
	taps: any[];
};

export const searchTaps = async (taps: any[]): Promise<SearchTapsResult> => {
	const results: SearchTapsResult['results'] = [];
	for (let i = 0; i < taps.length; i++) {
		const { beer, brewery } = await searchTap(taps[i]);
		if (beer && brewery) {
			results.push({ beer, brewery });
			taps[i].brewery_name = brewery.brewery_name?.trim();
			taps[i].brewery_slug = brewery.brewery_slug;
			taps[i].brewery_type = brewery.brewery_type?.trim();
			taps[i].beer_name = beer.beer_name?.trim();
			taps[i].beer_label = beer.beer_label;
			taps[i].beer_slug = beer.beer_slug;
			taps[i].beer_abv = beer.beer_abv;
			taps[i].beer_ibu = beer.beer_ibu;
			taps[i].beer_style = beer.beer_style?.trim();
			taps[i].term = beer.term?.trim();
			taps[i].hash = beer.hash;
		}
	}
	return { results, taps };
};
