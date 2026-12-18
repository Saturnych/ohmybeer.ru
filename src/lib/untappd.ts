import { runtimeEnvValue } from './runtime-env.ts';

const PUBLIC_UNTAPPD_REDIRECT_URL = runtimeEnvValue(
	import.meta.env?.PUBLIC_UNTAPPD_REDIRECT_URL,
	'PUBLIC_UNTAPPD_REDIRECT_URL',
	'http://localhost:3300',
);
const PUBLIC_UNTAPPD_API_URL = runtimeEnvValue(
	import.meta.env?.PUBLIC_UNTAPPD_API_URL,
	'PUBLIC_UNTAPPD_API_URL',
);
const PUBLIC_UNTAPPD_OAUTH_URL = runtimeEnvValue(
	import.meta.env?.PUBLIC_UNTAPPD_OAUTH_URL,
	'PUBLIC_UNTAPPD_OAUTH_URL',
);
const PRIVATE_UNTAPPD_AUTH_URL = runtimeEnvValue(
	import.meta.env?.PRIVATE_UNTAPPD_AUTH_URL,
	'PRIVATE_UNTAPPD_AUTH_URL',
);
const PUBLIC_UNTAPPD_CLIENT_ID = runtimeEnvValue(
	import.meta.env?.PUBLIC_UNTAPPD_CLIENT_ID,
	'PUBLIC_UNTAPPD_CLIENT_ID',
);
const PRIVATE_UNTAPPD_CLIENT_ID = runtimeEnvValue(
	import.meta.env?.PRIVATE_UNTAPPD_CLIENT_ID,
	'PRIVATE_UNTAPPD_CLIENT_ID',
);
const PRIVATE_UNTAPPD_CLIENT_SECRET = runtimeEnvValue(
	import.meta.env?.PRIVATE_UNTAPPD_CLIENT_SECRET,
	'PRIVATE_UNTAPPD_CLIENT_SECRET',
);
const PRIVATE_UNTAPPD_ACCESS_TOKEN = runtimeEnvValue(
	import.meta.env?.PRIVATE_UNTAPPD_ACCESS_TOKEN,
	'PRIVATE_UNTAPPD_ACCESS_TOKEN',
);

// Untappd search: {PUBLIC_UNTAPPD_API_URL}/search/beer?q=...&access_token=...
// OAuth: {PUBLIC_UNTAPPD_OAUTH_URL}/?client_id=...&response_type=code&redirect_url=...
// Token exchange: {PRIVATE_UNTAPPD_AUTH_URL}/?client_id=...&code=...

export const untappdOauthUri = (): string => {
	return `${PUBLIC_UNTAPPD_OAUTH_URL}/?client_id=${PUBLIC_UNTAPPD_CLIENT_ID}&response_type=code&redirect_url=${PUBLIC_UNTAPPD_REDIRECT_URL}`;
};

export const untappdAuthGetToken = async (code: string): Promise<string> => {
	let access_token = '';
	try {
		if ((PRIVATE_UNTAPPD_AUTH_URL || '').length > 0) {
			const authURI: string = `${PRIVATE_UNTAPPD_AUTH_URL}/?client_id=${PRIVATE_UNTAPPD_CLIENT_ID}&client_secret=${PRIVATE_UNTAPPD_CLIENT_SECRET}&response_type=code&redirect_url=${PUBLIC_UNTAPPD_REDIRECT_URL}&code=${code}`;
			const response: Response = await fetch(authURI, {
				method: 'GET',
				headers: {
					'Content-Type': 'application/json',
				},
			});
			const data = await response.json();
			if (data?.meta?.http_code === 200) {
				access_token = data?.response?.access_token ?? '';
			}
		}
	} catch (err) {
		console.error('untappdAuthGetToken error:', err);
	}
	return access_token;
};

export const untappdApiCall = async (
	method_name: string,
	qstring?: string,
	skipToken?: boolean,
): Promise<Record<string, string | number | undefined>> => {
	let data: Record<string, string | number | undefined> = {};
	try {
		if ((PUBLIC_UNTAPPD_API_URL || '').length > 0) {
			const auth: string =
				!!PRIVATE_UNTAPPD_ACCESS_TOKEN && !skipToken
					? `access_token=${PRIVATE_UNTAPPD_ACCESS_TOKEN}`
					: `client_id=${PRIVATE_UNTAPPD_CLIENT_ID}&client_secret=${PRIVATE_UNTAPPD_CLIENT_SECRET}`;
			const apiURI: string = `${PUBLIC_UNTAPPD_API_URL}/${method_name}?${qstring ? qstring + '&' : ''}${auth}`;
			const response: Response = await fetch(apiURI, {
				method: 'GET',
				headers: {
					'Content-Type': 'application/json',
				},
			});
			data = await response.json();
		}
	} catch (err) {
		console.error('untappdApiCall error:', err);
	}
	return data;
};

/*
untappdAuthGetToken data: {
  meta: { http_code: 200 },
  response: { access_token: '111111111111' }
}

{
  "meta": {
    "code": 200,
    "response_time": {
      "time": 0,
      "measure": "seconds"
    }
  },
  "notifications": {},
  "response": {}
}

{
  "meta": {
    "code": 500,
    "error_detail": "The user has not authorized this application or the token is invalid.",
    "error_type": "invalid_auth",
    "developer_friendly": "The user has not authorized this application or the token is invalid.",
    "response_time": {
      "time": 0,
      "measure": "seconds"
    }
  }
}
*/
