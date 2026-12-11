import { App, Editor, Notice, requestUrl, SuggestModal } from 'obsidian';
import { DATA_DRAGON_CDN } from './data-dragon';
import { Champion, getChampionSplashUrl, loadChampions } from './champion-picker';
import { NameSuggestModal } from './name-suggest-modal';

interface ChampionSkin {
	name: string;
	splashUrl: string;
}

interface SkinData {
	name: string;
	num: number;
	parentSkin?: number;
}

export async function openChampionSplashPicker(app: App, editor: Editor): Promise<void> {
	try {
		const champions = await loadChampions();
		new NameSuggestModal(app, champions, 'Busca un campeón...', (champion) => {
			void chooseChampionSplash(app, champion, (skin) => {
				editor.replaceSelection(`![${champion.name} - ${skin.name}](${skin.splashUrl})`);
			});
		}).open();
	} catch (error) {
		console.error('No se pudo cargar la lista de campeones para los splash arts.', error);
		new Notice('No se pudo cargar la lista de campeones. Comprueba tu conexión a internet.');
	}
}

export async function chooseChampionSplash(
	app: App,
	champion: Champion,
	onChoose: (skin: ChampionSkin) => void,
	isCurrent: () => boolean = () => true,
): Promise<void> {
	try {
		const skins = await loadChampionSkins(champion);
		if (isCurrent()) {
			new ChampionSkinSuggestModal(app, champion, skins, (skin) => {
				if (isCurrent()) {
					onChoose(skin);
				}
			}).open();
		}
	} catch (error) {
		console.error(`No se pudieron cargar los splash arts de ${champion.name}.`, error);
		new Notice(`No se pudieron cargar los splash arts de ${champion.name}. Comprueba tu conexión a internet.`);
	}
}

async function loadChampionSkins(champion: Champion): Promise<ChampionSkin[]> {
	const response = await requestUrl({
		url: `${DATA_DRAGON_CDN}/data/en_US/champion/${champion.id}.json`,
		throw: true,
	});
	const payload: unknown = response.json;
	if (!isRecord(payload) || !isRecord(payload.data)) {
		throw new Error('Data Dragon devolvió datos de aspectos no válidos.');
	}

	const championData = payload.data[champion.id];
	if (!isRecord(championData) || !Array.isArray(championData.skins)) {
		throw new Error(`Data Dragon no devolvió aspectos para ${champion.name}.`);
	}

	const allSkins = championData.skins.filter(isSkinData);
	if (allSkins.length !== championData.skins.length) {
		throw new Error(`Data Dragon devolvió aspectos no válidos para ${champion.name}.`);
	}
	const skins = allSkins.filter((skin) => skin.parentSkin === undefined);
	if (skins.length === 0) {
		throw new Error(`Data Dragon no devolvió aspectos base para ${champion.name}.`);
	}

	return skins.map((skin) => ({
		name: skin.name.toLocaleLowerCase() === 'default' ? 'Clásica' : skin.name,
		splashUrl: getChampionSplashUrl(champion, skin.num),
	}));
}

class ChampionSkinSuggestModal extends SuggestModal<ChampionSkin> {
	constructor(
		app: App,
		champion: Champion,
		private readonly skins: ChampionSkin[],
		private readonly onChoose: (skin: ChampionSkin) => void,
	) {
		super(app);
		this.setPlaceholder(`Elige un aspecto de ${champion.name}...`);
	}

	getSuggestions(query: string): ChampionSkin[] {
		const normalizedQuery = query.trim().toLocaleLowerCase();
		return this.skins.filter((skin) =>
			skin.name.toLocaleLowerCase().includes(normalizedQuery),
		);
	}

	renderSuggestion(skin: ChampionSkin, element: HTMLElement): void {
		element.addClass('lol-splash-suggestion');
		const thumbnail = element.createEl('img', { cls: 'lol-splash-thumbnail' });
		thumbnail.alt = '';
		thumbnail.src = skin.splashUrl;
		element.createSpan({ text: skin.name });
	}

	onChooseSuggestion(skin: ChampionSkin, _event: MouseEvent | KeyboardEvent): void {
		this.onChoose(skin);
	}
}

function isSkinData(value: unknown): value is SkinData {
	return (
		isRecord(value) &&
		typeof value.name === 'string' &&
		typeof value.num === 'number' &&
		Number.isInteger(value.num) &&
		(!('parentSkin' in value) ||
			(typeof value.parentSkin === 'number' && Number.isInteger(value.parentSkin)))
	);
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}
