const processEnv = typeof process === 'undefined' ? {} : process.env;

export const runtimeEnvValue = (fromMeta: unknown, name: string, fallback = ''): string => {
	if (typeof fromMeta === 'string' && fromMeta.length > 0) return fromMeta;
	const fromProcess = processEnv[name];
	if (typeof fromProcess === 'string' && fromProcess.length > 0) return fromProcess;
	return fallback;
};
