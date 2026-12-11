import { MarkdownRenderChild, MarkdownView, Menu, Notice, Plugin, type MarkdownPostProcessorContext } from 'obsidian';
import { CHAMPION_IMAGE_URL, loadChampions, type Champion } from './champion-picker';
import { preserveScroll, replaceWidgetBlock } from './widget-block';
import { renderWidgetTitle } from './widget-title';

const language = 'lol-tier-list';
const fence = String.fromCharCode(96).repeat(3);
const defaultTiers = [
	{ id: 'S', name: 'S', color: '#ff9a91' },
	{ id: 'A', name: 'A', color: '#ffbc87' },
	{ id: 'B', name: 'B', color: '#f7dd87' },
	{ id: 'C', name: 'C', color: '#bce29a' },
	{ id: 'D', name: 'D', color: '#9acde8' },
];

interface Tier {
	id: string;
	name: string;
	color: string;
}

interface ChampionPortrait {
	id: string;
	name: string;
}

interface RankedChampion extends ChampionPortrait {
	tier: string;
}

interface TierListData {
	id: string;
	title: string;
	tiers: Tier[];
	champions: RankedChampion[];
}

function tierBlock(payload: string): string {
	return fence + language + '\n' + payload + '\n' + fence;
}

export function newTierListBlock(): string {
	return '\n\n' + tierBlock(JSON.stringify({ id: crypto.randomUUID(), tiers: defaultTiers, champions: [] })) + '\n\n';
}

export function registerTierListWidget(plugin: Plugin): void {
	plugin.registerMarkdownCodeBlockProcessor(language, (source, element, context) => {
		const widget = element.createDiv({ cls: 'lol-tier-widget' });
		try {
			const data = decodeTierList(source);
			context.addChild(new TierListWidget(plugin, widget, context, source.trim(), data));
		} catch {
			widget.setText('No se pudo leer la tier list.');
		}
	});
}

function decodeTierList(source: string): TierListData {
	const value: unknown = JSON.parse(source);
	if (!value || typeof value !== 'object' || !('id' in value) || typeof value.id !== 'string' ||
		!('champions' in value) || !Array.isArray(value.champions) || !value.champions.every(isRankedChampion)) {
		throw new Error('Tier list no válida.');
	}
	const rawTiers = 'tiers' in value ? value.tiers : defaultTiers;
	if (!Array.isArray(rawTiers) || !rawTiers.every(isTier)) {
		throw new Error('Filas de tier no válidas.');
	}
	const tiers = [...new Map(rawTiers.map((tier) => [tier.id, { ...tier }])).values()];
	const ids = new Set(tiers.map(({ id }) => id));
	const champions = [...new Map(value.champions.filter(({ tier }) => ids.has(tier))
		.map((champion) => [champion.id, champion])).values()];
	const title = 'title' in value && typeof value.title === 'string' ? value.title : 'Tier list de campeones';
	return { id: value.id, title, tiers, champions };
}

function isTier(value: unknown): value is Tier {
	return !!value && typeof value === 'object' && 'id' in value && typeof value.id === 'string' && !!value.id &&
		'name' in value && typeof value.name === 'string' && !!value.name.trim() &&
		'color' in value && typeof value.color === 'string' && /^#[\da-f]{6}$/i.test(value.color);
}

function isRankedChampion(value: unknown): value is RankedChampion {
	return !!value && typeof value === 'object' && 'id' in value && typeof value.id === 'string' &&
		/^[a-z0-9]+$/i.test(value.id) && 'name' in value && typeof value.name === 'string' &&
		'tier' in value && typeof value.tier === 'string';
}

class TierListWidget extends MarkdownRenderChild {
	private active = false;
	private saving = false;
	private dirty = false;
	private editing = false;
	private loading = false;
	private catalog: Champion[] = [];
	private query = '';
	private dragged?: ChampionPortrait;
	private dropIndicator?: HTMLElement;

	constructor(
		private readonly plugin: Plugin,
		element: HTMLElement,
		private readonly context: MarkdownPostProcessorContext,
		private payload: string,
		private readonly data: TierListData,
	) {
		super(element);
	}

	onload(): void {
		this.active = true;
		this.render();
	}

	onunload(): void {
		this.active = false;
		this.clearDrag();
	}

	private render(): void {
		const root = this.containerEl;
		root.empty();
		renderWidgetTitle(root.createDiv({ cls: 'lol-widget-title' }), this.data.title, this.editing ? (title) => {
			if (!this.saving) {
				this.data.title = title;
				this.dirty = true;
			}
		} : undefined);
		for (const tier of this.data.tiers) {
			const row = root.createDiv({ cls: 'lol-tier-row', attr: { role: 'group', 'aria-label': 'Nivel ' + tier.name } });
			this.renderTierLabel(row, tier);
			row.ondragover = (event) => this.allowDrop(event, row, 'end');
			row.ondrop = (event) => this.drop(event, tier.id);
			const champions = row.createDiv({ cls: 'lol-tier-champions' });
			for (const champion of this.data.champions.filter((entry) => entry.tier === tier.id)) {
				const tile = this.renderPortrait(champions, champion);
				if (this.editing) {
					tile.onclick = (event) => this.openChampionMenu(event, champion, champion.tier);
					tile.ondragover = (event) => this.allowDrop(event, tile, isAfter(event, tile) ? 'after' : 'before');
					tile.ondrop = (event) => this.drop(event, tier.id, champion, isAfter(event, tile));
				}
			}
		}

		if (!this.editing) {
			const edit = root.createEl('button', { cls: 'lol-tier-save', text: 'Editar', attr: { type: 'button' } });
			edit.onclick = () => void this.startEditing();
			return;
		}

		const addTier = root.createEl('button', { cls: 'lol-tier-save', text: 'Añadir tier', attr: { type: 'button' } });
		addTier.onclick = () => {
			if (!this.saving) {
				this.data.tiers.push({ id: crypto.randomUUID(), name: 'Nuevo tier', color: '#b2bdd2' });
				this.markChanged();
			}
		};
		root.createEl('h5', { text: 'Campeones disponibles' });
		const search = root.createEl('input', {
			cls: 'lol-tier-search',
			attr: { type: 'search', placeholder: 'Buscar campeón…', 'aria-label': 'Buscar campeón por nombre' },
		});
		search.value = this.query;
		const pool = root.createDiv({ cls: 'lol-tier-champions lol-tier-pool' });
		pool.ondragover = (event) => this.allowDrop(event, pool, 'end');
		pool.ondrop = (event) => this.drop(event);
		search.oninput = () => {
			this.query = search.value;
			this.renderPool(pool);
		};
		this.renderPool(pool);
		const save = root.createEl('button', { cls: 'lol-tier-save', text: 'Guardar lista', attr: { type: 'button' } });
		save.disabled = this.saving;
		save.onclick = () => void this.save(save);
	}

	private renderTierLabel(row: HTMLElement, tier: Tier): void {
		const label = row.createDiv({ cls: 'lol-tier-label' });
		label.style.setProperty('--lol-tier-color', tier.color);
		if (!this.editing) {
			const [r, g, b] = [1, 3, 5].map((offset) => Number.parseInt(tier.color.slice(offset, offset + 2), 16));
			const brightness = (r ?? 0) * 0.299 + (g ?? 0) * 0.587 + (b ?? 0) * 0.114;
			label.style.setProperty('--lol-tier-text', brightness > 140 ? '#181818' : '#fff');
			label.setText(tier.name);
			return;
		}

		row.addClass('lol-tier-row-editing');
		const name = label.createEl('input', { attr: { type: 'text', 'aria-label': 'Nombre del tier', maxlength: '32' } });
		name.value = tier.name;
		name.oninput = () => {
			if (!this.saving) {
				tier.name = name.value.trim() || 'Tier sin nombre';
				row.setAttribute('aria-label', 'Nivel ' + tier.name);
				this.dirty = true;
			}
		};
		const controls = label.createDiv({ cls: 'lol-tier-label-controls' });
		const color = controls.createEl('input', { attr: { type: 'color', 'aria-label': 'Color del tier' } });
		color.value = tier.color;
		color.oninput = () => {
			if (!this.saving) {
				tier.color = color.value;
				label.style.setProperty('--lol-tier-color', tier.color);
				this.dirty = true;
			}
		};
		const remove = controls.createEl('button', { text: 'Eliminar', attr: { type: 'button', 'aria-label': 'Eliminar tier' } });
		remove.onclick = () => {
			if (!this.saving) {
				this.data.tiers = this.data.tiers.filter(({ id }) => id !== tier.id);
				this.data.champions = this.data.champions.filter((champion) => champion.tier !== tier.id);
				this.markChanged();
			}
		};
	}

	private renderPool(pool: HTMLElement): void {
		pool.empty();
		const ranked = new Set(this.data.champions.map(({ id }) => id));
		const query = normalizeName(this.query.trim());
		const available = this.catalog.filter(({ id, name }) => !ranked.has(id) && normalizeName(name).includes(query));
		for (const champion of available) {
			const tile = this.renderPortrait(pool, champion);
			tile.onclick = (event) => this.openChampionMenu(event, champion);
		}
		if (this.loading) {
			pool.createSpan({ text: 'Cargando campeones…' });
		} else if (!this.catalog.length) {
			const retry = pool.createEl('button', { text: 'Cargar campeones', attr: { type: 'button' } });
			retry.onclick = () => void this.startEditing();
		} else if (!available.length) {
			pool.createSpan({ text: query ? 'No hay campeones disponibles con ese nombre.' : 'Todos los campeones están clasificados.' });
		}
	}

	private renderPortrait(parent: HTMLElement, champion: ChampionPortrait): HTMLButtonElement {
		const tile = parent.createEl('button', {
			cls: 'lol-tier-champion',
			attr: { type: 'button', draggable: String(this.editing), 'aria-label': champion.name, title: champion.name },
		});
		tile.createEl('img', { attr: {
			src: CHAMPION_IMAGE_URL + '/' + champion.id + '.png', alt: '', draggable: 'false', loading: 'lazy',
		} });
		tile.ondragstart = (event) => {
			if (!this.editing || this.saving || !event.dataTransfer) {
				event.preventDefault();
				return;
			}
			this.dragged = champion;
			event.dataTransfer.effectAllowed = 'move';
			event.dataTransfer.setData('text/plain', champion.id);
		};
		tile.ondragend = () => this.clearDrag();
		return tile;
	}

	private allowDrop(event: DragEvent, element: HTMLElement, side: 'before' | 'after' | 'end'): void {
		if (!this.dragged || this.saving) {
			return;
		}
		event.preventDefault();
		event.stopPropagation();
		if (event.dataTransfer) {
			event.dataTransfer.dropEffect = 'move';
		}
		if (this.dropIndicator !== element) {
			this.dropIndicator?.removeAttribute('data-drop-side');
			this.dropIndicator = element;
		}
		element.setAttribute('data-drop-side', side);
	}

	private drop(event: DragEvent, tier?: string, target?: RankedChampion, after = false): void {
		const champion = this.dragged;
		if (!champion || this.saving) {
			return;
		}
		event.preventDefault();
		event.stopPropagation();
		this.clearDrag();
		if (tier && champion.id !== target?.id) {
			this.moveChampion(champion, tier, target, after);
		} else if (!tier) {
			this.removeChampion(champion.id);
		}
	}

	private clearDrag(): void {
		this.dragged = undefined;
		this.dropIndicator?.removeAttribute('data-drop-side');
		this.dropIndicator = undefined;
	}

	private moveChampion(champion: ChampionPortrait, tier: string, target?: RankedChampion, after = false): void {
		if (this.saving || !this.data.tiers.some(({ id }) => id === tier)) {
			return;
		}
		const ordered = this.data.champions.filter((entry) => entry.id !== champion.id);
		const index = target ? ordered.indexOf(target) + Number(after) : ordered.length;
		ordered.splice(index, 0, { id: champion.id, name: champion.name, tier });
		this.data.champions = ordered;
		this.markChanged();
	}

	private removeChampion(id: string): void {
		const remaining = this.data.champions.filter((entry) => entry.id !== id);
		if (remaining.length !== this.data.champions.length) {
			this.data.champions = remaining;
			this.markChanged();
		}
	}

	private openChampionMenu(event: MouseEvent, champion: ChampionPortrait, currentTier?: string): void {
		if (this.saving) {
			return;
		}
		const menu = new Menu();
		for (const tier of this.data.tiers.filter(({ id }) => id !== currentTier)) {
			menu.addItem((item) => item.setTitle((currentTier ? 'Mover a ' : 'Añadir a ') + tier.name)
				.onClick(() => this.moveChampion(champion, tier.id)));
		}
		if (currentTier) {
			menu.addSeparator();
			menu.addItem((item) => item.setTitle('Quitar campeón').setIcon('trash').onClick(() => this.removeChampion(champion.id)));
		}
		menu.showAtMouseEvent(event);
	}

	private async startEditing(): Promise<void> {
		if (!this.editing) {
			this.query = '';
		}
		this.editing = true;
		if (this.catalog.length) {
			this.render();
			return;
		}
		this.loading = true;
		this.render();
		try {
			this.catalog = await loadChampions();
		} catch {
			new Notice('No se pudo cargar el catálogo de campeones.');
		} finally {
			this.loading = false;
			if (this.active && this.editing) {
				this.render();
			}
		}
	}

	private markChanged(): void {
		this.dirty = true;
		this.render();
	}

	private async save(button: HTMLButtonElement): Promise<void> {
		const restoreScroll = preserveScroll(this.containerEl);
		this.clearDrag();
		if (!this.dirty) {
			this.editing = false;
			this.render();
			restoreScroll();
			return;
		}
		const view = this.plugin.app.workspace.getActiveViewOfType(MarkdownView);
		if (!view || view.file?.path !== this.context.sourcePath) {
			new Notice('Abre la nota que contiene la tier list para guardarla.');
			return;
		}
		this.saving = true;
		button.disabled = true;
		try {
			const next = JSON.stringify(this.data);
			const lineStart = this.context.getSectionInfo(this.containerEl)?.lineStart;
			await replaceWidgetBlock(view, tierBlock(this.payload), tierBlock(next), lineStart);
			this.payload = next;
			this.dirty = false;
			this.editing = false;
			if (this.active) {
				this.render();
			}
			restoreScroll(() => view.file?.path === this.context.sourcePath);
		} catch {
			new Notice('No se pudo guardar la tier list. Comprueba que el widget sigue en la nota.');
			button.disabled = false;
		} finally {
			this.saving = false;
		}
	}
}

function isAfter(event: DragEvent, tile: HTMLElement): boolean {
	const bounds = tile.getBoundingClientRect();
	return event.clientX >= bounds.left + bounds.width / 2;
}

function normalizeName(name: string): string {
	return name.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase();
}
