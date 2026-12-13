import { requestUrl } from 'obsidian';

export const DATA_DRAGON_ORIGIN = 'https://ddragon.leagueoflegends.com';
export const DATA_DRAGON_VERSION = '16.23.1';
export const DATA_DRAGON_CDN = `${DATA_DRAGON_ORIGIN}/cdn/${DATA_DRAGON_VERSION}`;

let latestCdn: Promise<string> | undefined;

export function getLatestDataDragonCdn(): Promise<string> {
	return latestCdn ??= fetchLatestCdn().catch((error: unknown) => {
		latestCdn = undefined;
		throw error;
	});
}

async function fetchLatestCdn(): Promise<string> {
	const response = await requestUrl({ url: `${DATA_DRAGON_ORIGIN}/api/versions.json`, throw: true });
	const versions: unknown = await response.json;
	const latest: unknown = Array.isArray(versions) ? versions[0] : undefined;
	if (typeof latest !== 'string' || !/^\d+\.\d+\.\d+$/.test(latest)) {
		throw new Error('No se pudo determinar la versión actual de Data Dragon.');
	}
	return `${DATA_DRAGON_ORIGIN}/cdn/${latest}`;
}
