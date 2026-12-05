import { getTableData, type TableData } from '$/lib/cheerio';
import { axiosRequest } from '$/lib/utils';

const { PRIVATE_PRICE_URL } = import.meta.env;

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
		console.error(err);
	}
	return res;
};
