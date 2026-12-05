import type { APIRoute } from 'astro';
import { getCollection, getEntry } from 'astro:content';
import { encodeHTMLEntities } from '$/lib/utils';
import pkg from '$/lib/pkg';

type Offer = {
	id: number;
	available: boolean;
	categoryId: number;
	count: number;
	measure: string;
	currencyId: string;
	price: number;
	name: string;
	vendor: string;
	shortDescription: string;
	description: string;
	url: string;
	abv: number;
	ibu: number;
	tap: number;
};

const getYMLFeed = async (site: string = pkg.homepage): Promise<string> => {
	const categories = [
		{ id: 101, name: 'Пиво' },
		{ id: 102, name: 'Сидр' },
	];

	const beersCollection = await getCollection('beers');
	const beers: Record<string, any>[] = beersCollection.map((item) => item.data);
	const tapsCollection = await getCollection('taps');
	const taps: Record<string, any>[] = tapsCollection.map((item) => item.data);
	const updatedAt = taps[0]?.updatedAt || new Date().toISOString();

	const findTap = (beer_slug: string) => taps.find((tap) => tap.beer_slug === beer_slug);

	const isCider = (beer_style?: string, beer_description?: string): boolean => {
		const style = (beer_style || '').toLowerCase();
		const description = (beer_description || '').toLowerCase();
		return style.includes('cider') || description.includes('cider') || description.includes('сидр');
	};

	const offers: Offer[] = [];
	for (const beer of beers) {
		const breweryRef = beer.brewery;
		const breweryId = typeof breweryRef === 'string' ? breweryRef : breweryRef?.id;
		const breweryCollectionName =
			typeof breweryRef === 'string' ? 'breweries' : breweryRef?.collection || 'breweries';
		if (!breweryId) continue;
		const breweryCollection = await getEntry(breweryCollectionName, breweryId);
		if (!breweryCollection) continue;
		const brewery: Record<string, any> = breweryCollection.data;
		const tap = findTap(beer.beer_slug);
		offers.push({
			id: beer.bid,
			available: !!tap,
			categoryId: isCider(beer.beer_style, beer.beer_description)
				? categories[1].id
				: categories[0].id,
			count: 500,
			measure: 'mlit',
			currencyId: 'RUB',
			price: tap?.price ? Math.round(tap.price / 2) : 1,
			name: `${tap?.brewery && brewery.brewery_name?.length > 20 ? tap.brewery : brewery.brewery_name} - ${tap?.beer && beer.beer_name.length > 30 ? tap.beer : beer.beer_name}`,
			vendor: brewery.brewery_name.trim(),
			shortDescription: `${beer.beer_style}${beer.beer_abv > 0 ? ', ABV: ' + beer.beer_abv : ''}${beer.beer_ibu > 0 ? ', IBU: ' + beer.beer_ibu : ''}, Чекинов в Untappd: ${beer.checkin_count}`,
			description: beer.beer_description || '',
			url: beer.beer_slug ? `${site}beers/${beer.beer_slug}/` : '',
			abv: beer.beer_abv,
			ibu: beer.beer_ibu,
			tap: tap ? tap.tap : 1000,
		});
	}
	offers.sort((a, b) => a.tap - b.tap);

	const popular: number[] = offers
		.filter((offer) => offer.available)
		.map((offer) => ({ id: offer.id, price: offer.price }))
		.sort((a, b) => b.price - a.price)
		.map((obj) => obj.id)
		.slice(0, 10);

	return `<?xml version="1.0" encoding="UTF-8"?>
	<yml_catalog date="${updatedAt}">
  <shop>
    <name>${encodeHTMLEntities(pkg.title)}</name>
    <company>${encodeHTMLEntities(pkg.title)}</company>
    <url>${pkg.homepage}</url>
    <currencies>
     <currency id="RUB" rate="1"></currency>
    </currencies>
    <categories>
      ${categories.map((category) => `<category id="${category.id}">${category.name}</category>`).join('\n')}
    </categories>
    <offers>
      ${offers
				.map(
					(offer) => `<offer id="${offer.id}"${offer.available ? '' : ' available="unknown"'}>
				<categoryId>${offer.categoryId}</categoryId>
				<count>${offer.count}</count>
        <measure>${offer.measure}</measure>
        <price>${offer.price}</price>
        <currencyId>${offer.currencyId}</currencyId>
        <name>${encodeHTMLEntities(offer.name)}</name>
        <vendor>${encodeHTMLEntities(offer.vendor)}</vendor>
        <shortDescription>${encodeHTMLEntities(offer.shortDescription)}</shortDescription>
        <description>${encodeHTMLEntities(offer.description)}</description>
        <url>${offer.url}</url>
        ${offer.abv > 0 ? `<param name="ABV">${offer.abv}</param>` : ''}
        ${offer.ibu > 0 ? `<param name="IBU">${offer.ibu}</param>` : ''}
        <param name="Объём" unit="мл">500</param>
        ${
					popular.includes(offer.id)
						? `
        <param name="is_popular">true</param>
        <param name="top_sales">true</param>
        <sales_notes>Хит продаж</sales_notes>`
						: ''
				}
        <pickup>${String(offer.available)}</pickup>
        <age unit="year">18</age>
      </offer>`,
				)
				.join('\n')}
    </offers>
  </shop>
  </yml_catalog>`;
};

export const GET: APIRoute = async ({ site }) => {
	const xml = await getYMLFeed(site?.href || pkg.homepage);
	return new Response(xml, {
		headers: {
			'Content-Type': 'application/xml',
		},
	});
};
