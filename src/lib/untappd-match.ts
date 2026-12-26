export const normalizeBeerName = (value: string): string =>
	value.trim().toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ');

// The tap list can omit a batch suffix that Untappd keeps, as in
// "Кружечка под Елочкой 2027" and "Кружечка Под Ёлочкой IPA №8/2027".
export const beerYearFitsTap = (tapBeer: string, foundBeer: string): boolean => {
	const tap = normalizeBeerName(tapBeer);
	const found = normalizeBeerName(foundBeer);
	const year = tap.match(/\b(20\d{2})\b/)?.[1];
	if (!year || !found.includes(year)) return false;
	const stem = tap.replace(year, '').replace(/\s+/g, ' ').trim();
	return stem.length >= 8 && found.startsWith(stem);
};

// A collaboration is stored as "Saliwa Oh, My Beer!", while Untappd keeps "SALIWA".
export const breweryCollaborationMatches = (tapBrewery: string, breweryName: string): boolean => {
	const tapName = normalizeBeerName(tapBrewery).replace(/,/g, '');
	const found = normalizeBeerName(breweryName).replace(/,/g, '');
	return found.length >= 4 && tapName.startsWith(`${found} `);
};
