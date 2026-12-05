import micromatch from 'micromatch';
import { untappdApiCall } from '$/lib/untappd';
import {
	fileExists,
	hashWithTextEncoder,
	parseJson,
	readFileSync,
	saveJsonFile,
} from '$/lib/utils';

export const searchBeer = async (searchstring: string): Promise<Record<string, any>> => {
	const qstring: string = encodeURI(`q=${searchstring}`);
	let result = await untappdApiCall('search/beer', qstring);
	const meta = result?.meta as { code?: number } | undefined;
	if (meta?.code !== 200) result = await untappdApiCall('search/beer', qstring, true);
	return Object.assign({ beers: {}, now: Date.now(), meta: result?.meta }, result?.response);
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
				const breweryMatches: boolean =
					tap.brewery?.length > 0
						? micromatch.isMatch(
								beers.items[ind].brewery.brewery_name.trim().toLowerCase(),
								`${tap.brewery.trim().toLowerCase()}*`,
							)
						: !tap.brewery;
				const beerMatches: boolean = micromatch.isMatch(
					beers.items[ind].beer.beer_name.trim().toLowerCase(),
					`${tap.beer.trim().toLowerCase()}*`,
				);
				if (breweryMatches && beerMatches) {
					matchedIndex = ind;
					break;
				}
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
