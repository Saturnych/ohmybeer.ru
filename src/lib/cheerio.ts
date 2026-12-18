// cheerio
import * as cheerio from 'cheerio';
import { parseGainupUpdatedAt } from './utils.ts';

const DEV =
	import.meta.env?.DEV === true ||
	(typeof process !== 'undefined' && process.env.NODE_ENV === 'development');

export type TapRow = {
	id: number;
	tap: number;
	raw: string;
	name: string;
	brewery?: string;
	beer: string;
	style?: string;
	format?: string;
	country?: string;
	updatedAt: string;
};

export type TableData = {
	taps: TapRow[];
	updatedAt: string;
};

export const getLocatorHtml = (source: string, path: string): string | null => {
	const $ = cheerio.load(source);
	return $(path).html();
};

export const getTable = (source: string): string | null => {
	return getLocatorHtml(source, 'div[id=table-row]');
};

export const getTableData = (source: string): TableData => {
	const empty: TableData = { taps: [], updatedAt: new Date().toISOString() };
	if (!source) return empty;

	const $ = cheerio.load(source);
	const updateHtml = $('p[id=update-date]').html();
	if (!updateHtml) return empty;

	const [updateDate] = updateHtml.split(': ').reverse();
	const updated: string[] = (updateDate || '')
		.split(' ')
		.map((m) => m.trim())
		.filter((f) => !!f);
	if (updated.length < 2) return empty;

	const updatedAt: string = parseGainupUpdatedAt(updated[0], updated[1]);
	if (!updatedAt) return empty;
	if (DEV) console.log('getTableData updatedAt:', updatedAt);

	const taps: TapRow[] = [];
	const table = $('div[id=table-row]').find('.table').find('tbody').children('tr');
	table.each((id, el) => {
		const tap: number = Number($(el).find('.tap-num').text().trim());
		const raw: string = $(el).find('.tap-name').text().trim();
		const name: string = raw.replace(`"`, ` - `).replace(`"`, ``);
		const parsed: string[] = name
			.split(' - ')
			.map((m) => m.trim())
			.filter((f) => !!f);
		const [brewery, data]: [string | undefined, string[]] =
			parsed.length > 1
				? [
						parsed[0].replaceAll(`&`, ``),
						parsed[1]
							.replaceAll(`"`, ``)
							.split(',')
							.map((m) => m.trim())
							.filter((f) => !!f),
					]
				: [
						undefined,
						(parsed[0] || '')
							.split(',')
							.map((m) => m.trim())
							.filter((f) => !!f),
					];
		const [beer, style]: string[] = (data[0] || '')
			.split('(')
			.map((m) => m.replaceAll(')', '').trim())
			.filter((f) => !!f);
		const format: string = data[1];
		const country: string = data[2];
		taps.push({
			id,
			tap,
			raw,
			name,
			brewery,
			beer,
			style,
			format,
			country,
			updatedAt,
		});
	});
	return { taps, updatedAt };
};
