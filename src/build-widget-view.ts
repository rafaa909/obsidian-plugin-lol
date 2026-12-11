import { Modal, Notice, type App } from 'obsidian';
import { parseRunePage } from './rune-page-view';
import { loadRuneStyles } from './rune-data';
import { readRunePageSelection, RuneGridEditor } from './rune-grid-modal';
import { renderRuneWidgetGrid } from './rune-widget-grid';
import { buildSections, MAX_BUILD_VARIANTS, safeImageUrl, type BuildAsset, type BuildSection, type BuildVariant, type BuildWidgetData } from './build-widget-data';
import { getBuildAssetAliases, hasBuildAsset, loadBuildAssets } from './build-assets';
import { NameSuggestModal } from './name-suggest-modal';

interface BuildViewControls {
	edit: () => void;
	editing: boolean;
	onVariantEditing: (editing: boolean) => void;
}
const variantSelections = new WeakMap<HTMLElement, Map<string, number>>();

export function renderBuildWidgetElement(
	root: HTMLElement, data: BuildWidgetData, app: App, controls: BuildViewControls,
): void {
	root.empty();
	root.addClass('lol-build-widget-rendered');
	root.toggleClass('is-build-editing', controls.editing);
	const header = root.createDiv({ cls: 'lol-build-widget-header' });
	const splashUrl = safeImageUrl(data.splashUrl);
	if (splashUrl) {
		const image = header.createEl('img', { cls: 'lol-build-widget-splash', attr: { src: splashUrl, alt: '' } });
		setSplashPosition(image, data.splashPosition);
	}
	const heading = header.createDiv({ cls: 'lol-build-widget-heading' });
	heading.createEl('h3', { text: data.title || (data.champion.name ? 'Build de ' + data.champion.name : 'Página de build') });
	if (data.champion.name) {
		heading.createEl('p', { text: [data.champion.name, data.lane].filter(Boolean).join(' · ') });
	}
	const editButton = heading.createEl('button', { text: 'Editar build', attr: { type: 'button' } });
	editButton.onclick = controls.edit;

	const grid = root.createDiv({ cls: 'lol-build-widget-grid' });
	const scroller = root.closest<HTMLElement>('.cm-scroller, .markdown-preview-view');
	const selections = (scroller && variantSelections.get(scroller)) || new Map<string, number>();
	if (scroller) {
		variantSelections.set(scroller, selections);
	}
	const groups: BuildSection[][] = [
		['runes', 'components', 'boots'],
		['spells', 'starting', 'core'],
		['situational', 'skills'],
	];
	for (const [index, group] of groups.entries()) {
		const column = grid.createDiv({ cls: index === 2 ? 'lol-build-column lol-build-column-wide' : 'lol-build-column' });
		for (const key of group) {
			const variants = controls.editing ? (data.sections[key] ??= []) : data.sections[key] ?? [];
			renderSection(column, key, variants, app, controls, selections, data.id);
		}
	}
}

export function setSplashPosition(image: HTMLImageElement, position = 25): void {
	image.style.setProperty('--lol-build-splash-position', position + '%');
}

function renderSection(grid: HTMLElement, key: BuildSection, variants: BuildVariant[], app: App, view: BuildViewControls,
	selections: Map<string, number>, buildId?: string): void {
	const section = grid.createDiv({ cls: ['lol-build-widget-section', 'lol-build-section-' + key] });
	section.createEl('h4', { text: buildSections[key] });
	const controls = section.createDiv({
		cls: 'lol-build-variants lol-build-variant-tabs',
		attr: { role: 'group', 'aria-label': 'Variantes de ' + buildSections[key] },
	});
	let buttons: HTMLButtonElement[] = [];
	const panel = section.createDiv({ cls: 'lol-build-variant-panel' });
	const actions = section.createDiv({ cls: 'lol-build-variants lol-build-section-actions' });
	const selectionKey = buildId ? buildId + ':' + key : undefined;
	let selected = Math.min(selectionKey ? selections.get(selectionKey) ?? 0 : 0, Math.max(0, variants.length - 1));
	let preview: HTMLElement | undefined;
	function holdHeight(height?: number): void {
		panel.toggleClass('is-height-held', height !== undefined);
		panel.style.setProperty('--lol-build-variant-height', height === undefined ? '' : height + 'px');
	}

	function renderTabs(): void {
		controls.empty();
		buttons = variants.map(({ name }, index) => {
			const label = name || 'Variante ' + (index + 1);
			const button = controls.createEl('button', { text: label, attr: { type: 'button', title: label, 'aria-pressed': String(index === selected) } });
			button.onclick = () => {
				if (index !== selected) {
					holdHeight();
					select(index);
				}
			};
			return button;
		});
	}

	function select(index: number): void {
		selected = index;
		rememberSelection();
		panel.empty();
		buttons.forEach((button, current) => button.setAttribute('aria-pressed', String(current === index)));
		const variant = variants[index];
		preview = renderVariant(panel, key, variant ?? { name: '', notes: '', assets: [] }, view.editing && !!variant);
	}

	function rememberSelection(): void {
		if (selectionKey) {
			if (selected > 0) {
				selections.set(selectionKey, selected);
			} else {
				selections.delete(selectionKey);
			}
		}
	}

	function renderActions(): void {
		actions.empty();
		if (!view.editing) {
			return;
		}
		const add = actions.createEl('button', { text: 'Añadir variante', attr: { type: 'button', 'aria-label': 'Añadir variante de ' + buildSections[key] } });
		add.disabled = variants.length >= MAX_BUILD_VARIANTS;
		if (add.disabled) {
			add.title = 'Máximo de cuatro variantes';
		}
		add.onclick = () => {
			const index = variants.length;
			if (index >= MAX_BUILD_VARIANTS) {
				return;
			}
			const close = beginEditing();
			if (!close) {
				return;
			}
			variants.push({ name: '', notes: '', assets: [] });
			close();
		};
		if (!variants.length) {
			return;
		}
		const editButton = actions.createEl('button', { text: key === 'runes' ? 'Editar runas' : 'Editar variante', attr: { type: 'button' } });
		editButton.onclick = () => {
			const variant = variants[selected];
			if (!variant || !preview) {
				return;
			}
			const close = beginEditing();
			if (!close) {
				return;
			}
			editButton.disabled = add.disabled = true;
			if (key === 'runes') {
				void editRunes(variant, preview, close);
			} else {
				editVariant(variant, preview, close);
			}
		};
		const remove = actions.createEl('button', { text: 'Eliminar', attr: { type: 'button', title: 'Eliminar variante', 'aria-label': 'Eliminar variante' } });
		remove.onclick = () => {
			const index = selected;
			const variant = variants[index];
			if (variant) {
				confirmRemove(variant.name || 'Variante ' + (index + 1), index);
			}
		};
	}

	function confirmRemove(name: string, index: number): void {
		const modal = new Modal(app).setTitle('Eliminar variante');
		modal.contentEl.createEl('p', { text: '¿Eliminar «' + name + '» de ' + buildSections[key] + '?' });
		const confirmActions = modal.contentEl.createDiv({ cls: 'lol-build-variants' });
		const cancel = confirmActions.createEl('button', { text: 'Cancelar', attr: { type: 'button' } });
		cancel.onclick = () => modal.close();
		const remove = confirmActions.createEl('button', { text: 'Eliminar', cls: 'mod-warning', attr: { type: 'button' } });
		remove.onclick = () => {
			const close = beginEditing();
			if (!close) {
				return;
			}
			holdHeight(panel.getBoundingClientRect().height);
			selected = Math.min(index, Math.max(0, variants.length - 2));
			rememberSelection();
			variants.splice(index, 1);
			modal.close();
			close();
		};
		modal.open();
	}

	function beginEditing(): (() => void) | undefined {
		if (!view.editing || section.closest('.lol-build-widget')?.querySelector('.is-editing-build-variant')) {
			new Notice('Guarda o cancela la edición abierta antes de editar otra variante.');
			return undefined;
		}
		section.addClass('is-editing-build-variant');
		view.onVariantEditing(true);
		buttons.forEach((button) => { button.disabled = true; });
		return () => {
			section.removeClass('is-editing-build-variant');
			view.onVariantEditing(false);
			renderTabs();
			select(selected);
			renderActions();
		};
	}

	function editVariant(variant: BuildVariant, preview: HTMLElement, close: () => void): void {
		const draft = structuredClone(variant);
		let saving = false;
		actions.empty();
		if (key === 'skills') {
			const skills = Array.from({ length: 18 }, (_, level) => draft.skills?.[level] ?? '');
			draft.skills = skills;
			preview.empty();
			renderSkills(preview, skills, (level, skill) => {
				if (!saving) {
					skills[level] = skills[level] === skill ? '' : skill;
				}
			});
		} else {
			const add = actions.createEl('button', { text: 'Añadir', attr: { type: 'button', 'aria-label': 'Añadir a ' + buildSections[key] } });
			const refreshAssets = () => {
				renderAssets(preview, draft.assets, (assetIndex) => {
					if (!saving) {
						draft.assets.splice(assetIndex, 1);
						refreshAssets();
					}
				});
				add.disabled = !canAddAsset(key, draft.assets);
			};
			add.onclick = async () => {
				add.disabled = true;
				try {
					const catalog = await loadBuildAssets(key);
					if (!add.isConnected || saving) {
						return;
					}
					const available = catalog.filter((asset) => !hasBuildAsset(draft.assets, asset));
					new NameSuggestModal(app, available, 'Busca por nombre…', (asset) => {
						if (add.isConnected && !saving && canAddAsset(key, draft.assets) && !hasBuildAsset(draft.assets, asset)) {
							draft.assets.push(asset);
							refreshAssets();
						}
					}, (asset) => asset.url, getBuildAssetAliases).open();
				} catch {
					new Notice('No se pudo cargar el catálogo.');
				} finally {
					if (add.isConnected && !saving) {
						add.disabled = !canAddAsset(key, draft.assets);
					}
				}
			};
			refreshAssets();
		}
		const save = actions.createEl('button', { text: 'Aplicar', cls: 'mod-cta', attr: { type: 'button' } });
		const cancel = actions.createEl('button', { text: 'Cancelar', attr: { type: 'button' } });
		cancel.onclick = close;
		save.onclick = () => {
			saving = true;
			if (key === 'skills') {
				variant.skills = draft.skills;
			} else {
				variant.assets = draft.assets;
			}
			close();
		};
	}

	async function editRunes(variant: BuildVariant, preview: HTMLElement, close: () => void): Promise<void> {
		try {
			const styles = await loadRuneStyles();
			if (!preview.isConnected) {
				return;
			}
			const page = variant.runePage ? parseRunePage(variant.runePage) : null;
			const selection = page ? readRunePageSelection(page, styles) : undefined;
			preview.addClass('is-editing');
			const runeGrid = new RuneGridEditor(section, styles, selection, (markup) => {
				Object.assign(variant, { runePage: markup, assets: [] });
			}, close, true, (markup) => renderRuneWidgetGrid(preview, markup, styles, runeGrid.branchIds, runeGrid));
			runeGrid.renderGrid();
			actions.empty();
			const save = actions.createEl('button', { text: 'Aplicar runas', cls: 'mod-cta', attr: { type: 'button' } });
			save.onclick = () => void runeGrid.save();
			const cancel = actions.createEl('button', { text: 'Cancelar', attr: { type: 'button' } });
			cancel.onclick = close;
		} catch {
			close();
			new Notice('No se pudo abrir la cuadrícula de runas.');
		}
	}

	renderTabs();
	select(selected);
	renderActions();
}

function renderVariant(panel: HTMLElement, key: BuildSection, variant: BuildVariant, editableNotes: boolean): HTMLElement {
	const preview = panel.createDiv({ cls: key === 'runes' ? 'lol-rune-widget-preview lol-build-rune-page' : '' });
	if (key === 'skills') {
		renderSkills(preview, variant.skills ?? []);
	} else if (key === 'runes' && variant.runePage) {
		void renderBuildRunes(preview, variant.runePage);
	} else {
		renderAssets(preview, variant.assets);
	}
	if (editableNotes || variant.notes.trim()) {
		const slot = panel.createDiv({ cls: editableNotes ? 'lol-build-notes-slot is-editable' : 'lol-build-notes-slot' });
		if (editableNotes) {
			const input = slot.createEl('textarea', {
				cls: 'lol-build-variant-notes-input',
				attr: { 'aria-label': 'Notas de la variante', placeholder: 'Escribe una nota…', rows: '2' },
			});
			input.value = variant.notes;
			input.oninput = () => { variant.notes = input.value; };
		} else {
			slot.createDiv({ cls: 'lol-build-notes', text: variant.notes });
		}
	}
	return preview;
}

function canAddAsset(key: BuildSection, assets: readonly BuildAsset[]): boolean {
	return key !== 'spells' || assets.length < 2;
}

function renderAssets(preview: HTMLElement, assets: readonly BuildAsset[], remove?: (index: number) => void): void {
	const scroll = preview.firstElementChild?.scrollLeft ?? 0;
	preview.empty();
	const row = preview.createDiv({ cls: 'lol-build-widget-assets' });
	for (const [index, asset] of assets.entries()) {
		const src = safeImageUrl(asset.url);
		if (!src) {
			continue;
		}
		const icon = remove ? row.createEl('button', { cls: 'lol-build-widget-icon', attr: {
			type: 'button', title: 'Quitar ' + asset.name, 'aria-label': 'Quitar ' + asset.name,
		} }) : row.createSpan({ cls: 'lol-build-widget-icon', attr: { title: asset.name } });
		icon.createEl('img', { attr: { src, alt: remove ? '' : asset.name } });
		if (remove) {
			icon.onclick = () => remove(index);
		}
	}
	row.scrollLeft = scroll;
}

async function renderBuildRunes(preview: HTMLElement, markup: string): Promise<void> {
	renderRuneWidgetGrid(preview, markup, []);
	try {
		const styles = await loadRuneStyles();
		const page = parseRunePage(markup);
		if (page && preview.parentElement && !preview.hasClass('is-editing')) {
			const { primaryStyle, secondaryStyle } = readRunePageSelection(page, styles);
			renderRuneWidgetGrid(preview, markup, styles, [primaryStyle.id, secondaryStyle.id]);
		}
	} catch {
		// The saved rune icons remain visible if the catalog is unavailable.
	}
}

export function renderSkills(panel: HTMLElement, skills: readonly string[], onSelect?: (index: number, skill: string) => void): void {
	const scroll = panel.createDiv({ cls: 'lol-build-skill-scroll', attr: { tabindex: '0', 'aria-label': 'Orden de habilidades por nivel' } });
	const table = scroll.createEl('table', { cls: 'lol-build-skill-table' });
	const heading = table.createEl('thead').createEl('tr');
	heading.createEl('th', { text: 'Nv.', attr: { scope: 'col', 'aria-label': 'Nivel' } });
	const levels = Array.from({ length: 18 }, (_, index) => index + 1);
	for (const level of levels) {
		heading.createEl('th', { text: String(level), attr: { scope: 'col' } });
	}
	const body = table.createEl('tbody');
	const buttons = levels.map(() => new Map<string, HTMLButtonElement>());
	for (const skill of ['Q', 'W', 'E', 'R']) {
		const row = body.createEl('tr');
		row.createEl('th', { text: skill, attr: { scope: 'row' } });
		for (const level of levels) {
			const index = level - 1;
			const active = skills[index] === skill;
			if (!onSelect) {
				row.createEl('td', { text: active ? skill : '', cls: active ? 'is-selected' : '' });
				continue;
			}
			const column = buttons[index];
			const button = row.createEl('td', { cls: 'lol-build-skill-edit-cell' }).createEl('button', {
				text: active ? skill : '',
				attr: { type: 'button', 'aria-label': skill + ', nivel ' + level, 'aria-pressed': String(active) },
			});
			column?.set(skill, button);
			button.onclick = () => {
				onSelect(index, skill);
				column?.forEach((control, key) => {
					const selected = skills[index] === key;
					control.setAttribute('aria-pressed', String(selected));
					control.setText(selected ? key : '');
				});
			};
		}
	}
}
