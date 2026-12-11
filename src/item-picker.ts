import { App, Editor, Notice, requestUrl } from 'obsidian';
import { DATA_DRAGON_ORIGIN } from './data-dragon';
import { NameSuggestModal } from './name-suggest-modal';

const SUMMONERS_RIFT_MAP_ID = '11';

export interface GameItem {
	id: string;
	name: string;
	iconUrl: string;
	tags: string[];
	cost?: number;
	hasRecipe: boolean;
	buildsIntoItem: boolean;
}

interface StoreItem {
	name: string;
	gold: { total?: unknown };
	tags?: unknown;
	from?: unknown;
	into?: unknown;
}

type ItemLanguageCode = 'es_ES' | 'en_US';

interface ItemLanguage {
	code: ItemLanguageCode;
	name: string;
}

const ITEM_LANGUAGES: ItemLanguage[] = [
	{ code: 'es_ES', name: 'Español' },
	{ code: 'en_US', name: 'English' },
];

const cachedItems: Partial<Record<ItemLanguageCode, Promise<GameItem[]>>> = {};
let itemVersion: Promise<string> | undefined;

export function openItemPicker(app: App, editor: Editor): void {
	new NameSuggestModal(app, ITEM_LANGUAGES, 'Elige el idioma...', (language) => {
		void openItemsInLanguage(app, editor, language);
	}).open();
}

async function openItemsInLanguage(
	app: App,
	editor: Editor,
	language: ItemLanguage,
): Promise<void> {
	try {
		const items = await loadItems(language.code);
		new NameSuggestModal(app, items, 'Busca un objeto...', (item) => {
			editor.replaceSelection(`![${item.name}](${item.iconUrl})`);
		}).open();
	} catch (error) {
		console.error(`No se pudo cargar la lista de objetos en ${language.name}.`, error);
		new Notice(
			`No se pudo cargar la lista de objetos en ${language.name}. Comprueba tu conexión a internet.`,
		);
	}
}

export function loadItems(language: ItemLanguageCode = 'es_ES'): Promise<GameItem[]> {
	return cachedItems[language] ??= fetchItems(language).catch((error: unknown) => {
		delete cachedItems[language];
		throw error;
	});
}

async function fetchItems(language: ItemLanguageCode): Promise<GameItem[]> {
	itemVersion ??= fetchItemVersion().catch((error: unknown) => {
		itemVersion = undefined;
		throw error;
	});
	const cdn = `${DATA_DRAGON_ORIGIN}/cdn/${await itemVersion}`;
	const dataUrl = `${cdn}/data/${language}/item.json`;
	const response = await requestUrl({ url: dataUrl, throw: true });
	return parseItems(await response.json, cdn);
}

async function fetchItemVersion(): Promise<string> {
	const response = await requestUrl({ url: `${DATA_DRAGON_ORIGIN}/api/versions.json`, throw: true });
	const versions: unknown = await response.json;
	const latest: unknown = Array.isArray(versions) ? versions[0] : undefined;
	if (typeof latest !== 'string' || !/^\d+\.\d+\.\d+$/.test(latest)) {
		throw new Error('No se pudo determinar la versión actual de Data Dragon.');
	}
	return latest;
}

function parseItems(payload: unknown, cdn: string): GameItem[] {
	if (!isRecord(payload) || !isRecord(payload.data)) {
		throw new Error('La respuesta de Data Dragon no contiene datos de objetos válidos.');
	}

	const entries = Object.entries(payload.data).filter((entry): entry is [string, StoreItem] =>
		/^\d+$/.test(entry[0]) && isGameItem(entry[1]));
	const availableIds = new Set(entries.map(([id]) => id));
	const recipeComponents = new Set(entries.flatMap(([, item]) => stringList(item.from)));
	const itemsByName = new Map<string, GameItem>();
	for (const [id, value] of entries) {
		const name = getDisplayName(value.name);
		if (!name) {
			continue;
		}
		const key = name.toLocaleLowerCase();
		const existing = itemsByName.get(key);
		if (!existing || Number(id) < Number(existing.id)) {
			itemsByName.set(key, {
				id,
				name,
				iconUrl: `${cdn}/img/item/${id}.png`,
				tags: stringList(value.tags),
				cost: typeof value.gold.total === 'number' ? value.gold.total : undefined,
				hasRecipe: stringList(value.from).length > 0,
				buildsIntoItem: recipeComponents.has(id) || stringList(value.into).some((upgrade) => availableIds.has(upgrade)),
			});
		}
	}

	const items = [...itemsByName.values()];
	if (items.length === 0) {
		throw new Error('La respuesta de Data Dragon no contiene objetos válidos.');
	}

	return items.sort((first, second) => first.name.localeCompare(second.name));
}

function isGameItem(value: unknown): value is StoreItem {
	return (
		isRecord(value) &&
		typeof value.name === 'string' &&
		value.name.trim().length > 0 &&
		isRecord(value.maps) &&
		value.maps[SUMMONERS_RIFT_MAP_ID] === true &&
		isRecord(value.gold) &&
		value.gold.purchasable === true &&
		value.inStore !== false &&
		value.hideFromAll !== true
	);
}

function stringList(value: unknown): string[] {
	return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : [];
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getDisplayName(name: string): string {
	const primaryName = name.split(/<br\s*\/?>/i, 1)[0] ?? '';
	return primaryName.replace(/<[^>]*>/g, '').trim();
}
