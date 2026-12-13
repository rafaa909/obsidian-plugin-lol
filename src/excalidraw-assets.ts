import { App, FileView, Notice, Plugin } from 'obsidian';
import { safeImageUrl } from './build-widget-data';
import { loadChampionAbilities } from './champion-ability-picker';
import { type Champion, getChampionIconUrl, loadChampions } from './champion-picker';
import { chooseChampionSplash } from './champion-splash-picker';
import { DATA_DRAGON_CDN } from './data-dragon';
import { loadItems } from './item-picker';
import { NameSuggestModal } from './name-suggest-modal';
import { isRankOrPositionIcon, positionIcons, rankIcons } from './rank-position-icons';
import { loadRuneStyles, RUNE_IMAGE_CDN } from './rune-data';
import { STAT_SHARD_ROWS } from './rune-grid-modal';
import { loadSummonerSpells } from './summoner-picker';

const VIEW_TYPE = 'excalidraw';

interface ImageAsset {
	name: string;
	url: string;
}

interface ExcalidrawSession {
	addImage(x: number, y: number, url: string): Promise<string | null>;
	addElementsToView(repositionToCursor: boolean, save: boolean): Promise<boolean>;
	destroy(): void;
}

interface ExcalidrawWindow extends Window {
	ExcalidrawAutomate?: { getAPI(view: FileView): ExcalidrawSession };
}

export function registerExcalidrawAssets(plugin: Plugin): () => boolean {
	const { app } = plugin;
	let enabled = true;
	plugin.register(() => { enabled = false; });

	function openPicker(checking: boolean): boolean {
		const view = app.workspace.getActiveViewOfType(FileView);
		const file = view?.file;
		if (!file || view.getViewType() !== VIEW_TYPE) {
			return false;
		}
		if (checking) {
			return true;
		}

		const document = view.containerEl.ownerDocument;
		const automation = (document.defaultView as ExcalidrawWindow | null)?.ExcalidrawAutomate
			?? (window as ExcalidrawWindow).ExcalidrawAutomate;
		if (typeof automation?.getAPI !== 'function') {
			new Notice('Activa o actualiza Excalidraw para insertar imágenes.');
			return true;
		}

		const isCurrent = () => enabled && view.file === file
			&& app.workspace.getLeavesOfType(VIEW_TYPE).some((leaf) => leaf.view === view);
		const insert = async (url: string) => {
			try {
				if (!isCurrent()) return;
				const source = isRankOrPositionIcon(url) ? url : safeImageUrl(url);
				if (!source) {
					throw new Error('Origen de imagen no válido.');
				}
				const session = automation.getAPI(view);
				try {
					const id = await session.addImage(0, 0, source);
					if (!isCurrent()) return;
					if (!id || !await session.addElementsToView(true, true)) {
						throw new Error('Excalidraw no pudo añadir la imagen al dibujo.');
					}
				} finally {
					session.destroy();
				}
			} catch (error) {
				console.error('No se pudo insertar la imagen en Excalidraw.', error);
				if (isCurrent()) new Notice('No se pudo insertar la imagen en Excalidraw.');
			}
		};

		openAssetPicker(app, (url) => { void insert(url); }, isCurrent);
		return true;
	}

	plugin.addCommand({
		id: 'insert-excalidraw-asset',
		name: 'Insertar imagen en Excalidraw',
		checkCallback: openPicker,
	});

	return () => openPicker(false);
}

function openAssetPicker(app: App, insert: (url: string) => void, isCurrent: () => boolean): void {
	async function load<T>(getOptions: () => Promise<T[]>, show: (options: T[]) => void): Promise<void> {
		if (!isCurrent()) return;
		try {
			const options = await getOptions();
			if (isCurrent()) show(options);
		} catch (error) {
			console.error('No se pudo cargar el catálogo de imágenes para Excalidraw.', error);
			if (isCurrent()) new Notice('No se pudo cargar el catálogo. Comprueba tu conexión a internet.');
		}
	}

	const pickAsset = (options: ImageAsset[]) => {
		new NameSuggestModal(app, options, 'Busca una imagen…', ({ url }) => insert(url), ({ url }) => url).open();
	};
	const pickChampion = (choose: (champion: Champion) => void) => load(loadChampions, (champions) => {
		new NameSuggestModal(app, champions, 'Busca un campeón…', choose, getChampionIconUrl).open();
	});

	const categories = [
		{ name: 'Campeones', open: () => pickChampion((champion) => insert(getChampionIconUrl(champion))) },
		{ name: 'Splash arts y aspectos', open: () => pickChampion((champion) => {
			void chooseChampionSplash(app, champion, ({ splashUrl }) => insert(splashUrl), isCurrent);
		}) },
		{ name: 'Habilidades', open: () => pickChampion((champion) => {
			void load(async () => (await loadChampionAbilities(champion.id))
				.map(({ name, imageUrl }) => ({ name, url: imageUrl })), pickAsset);
		}) },
		{ name: 'Objetos', open: () => load(async () => (await loadItems())
			.map(({ name, iconUrl }) => ({ name, url: iconUrl })), pickAsset) },
		{ name: 'Runas, ramas y fragmentos', open: () => load(loadRuneAssets, pickAsset) },
		{ name: 'Hechizos de invocador', open: () => load(async () => (await loadSummonerSpells())
			.map(({ name, image }) => ({ name, url: `${DATA_DRAGON_CDN}/img/spell/${image}` })), pickAsset) },
		{ name: 'Rangos', open: () => pickAsset(rankIcons) },
		{ name: 'Posiciones', open: () => pickAsset(positionIcons) },
	];
	new NameSuggestModal(app, categories, 'Elige una categoría de League of Legends…', ({ open }) => {
		if (isCurrent()) void Promise.resolve().then(() => { if (isCurrent()) return open(); });
	}).open();
}

async function loadRuneAssets(): Promise<ImageAsset[]> {
	const styles = await loadRuneStyles();
	const icons = [
		...styles.flatMap((style) => [style, ...style.slots.flatMap(({ runes }) => runes)]),
		...STAT_SHARD_ROWS.flatMap(({ options }) => options),
	];
	return Array.from(new Map(icons.map(({ name, icon }) =>
		[icon, { name, url: `${RUNE_IMAGE_CDN}/${icon}` }],
	)).values());
}

