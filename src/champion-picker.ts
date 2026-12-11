import { App, Editor, Notice, requestUrl } from 'obsidian';
import { DATA_DRAGON_CDN } from './data-dragon';
import { NameSuggestModal } from './name-suggest-modal';

const CHAMPION_DATA_URL = `${DATA_DRAGON_CDN}/data/en_US/champion.json`;

export interface Champion {
	id: string;
	name: string;
	key: string;
}

let cachedChampions: Champion[] | undefined;
export const CHAMPION_IMAGE_URL = `${DATA_DRAGON_CDN}/img/champion`;
export const CHAMPION_SPLASH_URL = 'https://ddragon.leagueoflegends.com/cdn/img/champion/splash';
export const CHAMPION_LOADING_URL = 'https://ddragon.leagueoflegends.com/cdn/img/champion/loading';

export function getChampionIconUrl(champion: Champion): string {
	return `${CHAMPION_IMAGE_URL}/${champion.id}.png`;
}

export function getChampionSplashUrl(champion: Champion, skin = 0): string {
	return `${CHAMPION_SPLASH_URL}/${champion.id}_${skin}.jpg`;
}

export function getChampionLoadingUrl(champion: Champion, skin = 0): string {
	return `${CHAMPION_LOADING_URL}/${champion.id}_${skin}.jpg`;
}

export function getChampionEmojiUrl(champion: Champion): string {
	return getChampionIconUrl(champion);
}

export async function openChampionPicker(app: App, editor: Editor): Promise<void> {
	try {
		const champions = await loadChampions();
		new NameSuggestModal(
			app,
			champions,
			'Busca un campeón...',
			(champion) =>
				editor.replaceSelection(
					`![${champion.name}](${getChampionIconUrl(champion)})`,
				),
		).open();
	} catch (error) {
		console.error('No se pudo cargar la lista de campeones.', error);
		new Notice('No se pudo cargar la lista de campeones. Comprueba tu conexión a internet.');
	}
}

export async function loadChampions(): Promise<Champion[]> {
	if (cachedChampions) {
		return cachedChampions;
	}

	const response = await requestUrl({ url: CHAMPION_DATA_URL, throw: true });
	const payload: unknown = await response.json;
	cachedChampions = parseChampions(payload);
	return cachedChampions;
}

function parseChampions(payload: unknown): Champion[] {
	if (
		typeof payload !== 'object' ||
		payload === null ||
		!('data' in payload) ||
		typeof payload.data !== 'object' ||
		payload.data === null
	) {
		throw new Error('La respuesta de Data Dragon no contiene datos de campeones válidos.');
	}

	const champions = Object.values(payload.data).filter(isChampion);
	if (champions.length === 0 || champions.length !== Object.keys(payload.data).length) {
		throw new Error('La respuesta de Data Dragon contiene una lista de campeones no válida.');
	}

	return champions.sort((first, second) => first.name.localeCompare(second.name));
}

function isChampion(value: unknown): value is Champion {
	return (
		typeof value === 'object' &&
		value !== null &&
		'id' in value &&
		typeof value.id === 'string' &&
		'name' in value &&
		typeof value.name === 'string' &&
		'key' in value &&
		typeof value.key === 'string'
	);
}
