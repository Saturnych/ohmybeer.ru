import { getTableData, type TableData } from './cheerio.ts';
import { runtimeEnvValue } from './runtime-env.ts';
import { axiosRequest } from './utils.ts';

const PRIVATE_PRICE_URL = runtimeEnvValue(import.meta.env?.PRIVATE_PRICE_URL, 'PRIVATE_PRICE_URL');

export const getPriceTableData = async (): Promise<TableData> => {
	let res: TableData = {
		taps: [],
		updatedAt: new Date().toISOString(),
	};
	try {
		if ((PRIVATE_PRICE_URL || '').length > 0) {
			const url: URL = new URL(PRIVATE_PRICE_URL);
			const response = await axiosRequest(url.pathname, url.origin);
			const remote: string = response?.data || '';
			res = getTableData(remote);
		}
	} catch (err) {
		const message = err instanceof Error ? err.message : 'price fetch failed';
		console.error(`Price page request failed: ${message}`);
	}
	return res;
};
