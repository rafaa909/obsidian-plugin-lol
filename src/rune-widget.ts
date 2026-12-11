import { MarkdownRenderChild, MarkdownView, Notice, Plugin, type MarkdownPostProcessorContext } from 'obsidian';
import { loadRuneStyles, type RuneStyle } from './rune-data';
import { readRunePageSelection, RuneGridEditor } from './rune-grid-modal';
import { parseRunePage } from './rune-page-view';
import { renderRuneWidgetGrid } from './rune-widget-grid';
import { preserveScroll, replaceWidgetBlock } from './widget-block';
import { renderWidgetTitle } from './widget-title';

const language = 'lol-rune-page';
const fence = String.fromCharCode(96).repeat(3);

interface RuneWidgetData {
	id: string;
	title?: string;
	markup?: string;
}

function runeBlock(payload: string): string {
	return fence + language + '\n' + payload + '\n' + fence;
}

export function newRunePageBlock(markup?: string): string {
	const data: RuneWidgetData = { id: crypto.randomUUID(), markup };
	return '\n\n' + runeBlock(JSON.stringify(data)) + '\n\n';
}

export function registerRuneWidget(plugin: Plugin): void {
	plugin.registerMarkdownCodeBlockProcessor(language, (source, element, context) => {
		const card = element.createDiv({ cls: 'lol-rune-widget' });
		try {
			const payload = source.trim();
			const data: unknown = JSON.parse(payload);
			if (!data || typeof data !== 'object' || !('id' in data) || typeof data.id !== 'string' ||
				('markup' in data && typeof data.markup !== 'string')) {
				throw new Error('Página de runas no válida.');
			}
			const markup = 'markup' in data && typeof data.markup === 'string' ? data.markup : undefined;
			const title = 'title' in data && typeof data.title === 'string' ? data.title : 'Página de runas';
			context.addChild(new RuneWidget(plugin, card, context, payload, { id: data.id, markup, title }));
		} catch {
			card.setText('No se pudo leer la página de runas.');
		}
	});
}

class RuneWidget extends MarkdownRenderChild {
	private active = false;
	private loadingPreview = false;
	private initialPreview?: string;
	private styles: RuneStyle[] = [];
	private branchIds?: readonly [number, number];

	constructor(
		private readonly plugin: Plugin,
		element: HTMLElement,
		private readonly context: MarkdownPostProcessorContext,
		private payload: string,
		private readonly data: RuneWidgetData,
	) {
		super(element);
	}

	onload(): void {
		this.active = true;
		this.loadingPreview = !this.data.markup;
		this.render();
		void this.loadPreviewBranches();
	}

	onunload(): void {
		this.active = false;
	}

	private render(): void {
		const card = this.containerEl;
		card.empty();
		const heading = card.createDiv({ cls: 'lol-widget-title' });
		renderWidgetTitle(heading, this.data.title ?? '');
		const preview = card.createDiv({ cls: 'lol-rune-widget-preview' });
		const markup = this.data.markup ?? this.initialPreview;
		if (markup) {
			renderRuneWidgetGrid(preview, markup, this.styles, this.branchIds);
		}
		const actions = card.createDiv({ cls: 'lol-rune-inline-toolbar' });
		const edit = actions.createEl('button', { text: 'Editar', attr: { type: 'button', 'aria-label': 'Editar página de runas' } });
		edit.disabled = this.loadingPreview;
		edit.onclick = () => void this.edit(edit, heading, preview, actions);
	}

	private async loadPreviewBranches(): Promise<void> {
		try {
			this.styles = await loadRuneStyles();
			const page = this.data.markup && parseRunePage(this.data.markup);
			const selection = page ? readRunePageSelection(page, this.styles) : undefined;
			const grid = new RuneGridEditor(this.containerEl, this.styles, selection, () => {}, () => {}, false);
			this.branchIds = grid.branchIds;
			if (!this.data.markup) {
				this.initialPreview = grid.getMarkup();
			}
		} catch {
			// Leave Editar available to retry loading the catalog.
		} finally {
			this.loadingPreview = false;
			if (this.active && !this.containerEl.hasClass('is-choosing-runes')) {
				this.render();
			}
		}
	}

	private async edit(button: HTMLButtonElement, heading: HTMLElement, preview: HTMLElement, actions: HTMLElement): Promise<void> {
		const view = this.plugin.app.workspace.getActiveViewOfType(MarkdownView);
		const file = view?.file;
		if (!view || !file || file.path !== this.context.sourcePath) {
			new Notice('Abre la nota que contiene la página de runas para editarla.');
			return;
		}
		button.disabled = true;
		this.containerEl.addClass('is-choosing-runes');
		try {
			const styles = await loadRuneStyles();
			if (!this.active || view.file !== file) {
				this.containerEl.removeClass('is-choosing-runes');
				return;
			}
			this.styles = styles;
			const section = this.context.getSectionInfo(this.containerEl);
			const page = this.data.markup ? parseRunePage(this.data.markup) : null;
			const selection = page ? readRunePageSelection(page, styles) : undefined;
			let title = this.data.title ?? '';
			const grid = new RuneGridEditor(this.containerEl, styles, selection, async (markup) => {
				if (view.file !== file) {
					throw new Error('La nota activa ha cambiado.');
				}
				const next = JSON.stringify({ ...this.data, markup, title: title.trim() });
				const restoreScroll = preserveScroll(this.containerEl);
				await replaceWidgetBlock(view, runeBlock(this.payload), runeBlock(next), section?.lineStart);
				restoreScroll(() => view.file === file);
				this.payload = next;
				this.data.markup = markup;
				this.data.title = title.trim();
				this.branchIds = grid.branchIds;
			}, () => {
				if (this.active) {
					this.containerEl.removeClass('is-choosing-runes');
					this.render();
				}
			}, true, (markup) => {
				renderRuneWidgetGrid(preview, markup, styles, grid.branchIds, grid);
			});
			grid.renderGrid();
			renderWidgetTitle(heading, title, (value) => { title = value; });
			actions.empty();
			const save = actions.createEl('button', { cls: 'mod-cta', text: 'Guardar', attr: { type: 'button' } });
			save.onclick = () => void grid.save();
			const cancel = actions.createEl('button', { text: 'Cancelar', attr: { type: 'button' } });
			cancel.onclick = () => {
				this.containerEl.removeClass('is-choosing-runes');
				this.render();
			};
		} catch {
			this.containerEl.removeClass('is-choosing-runes');
			new Notice('No se pudo abrir el editor de runas. Comprueba tu conexión a internet.');
		} finally {
			button.disabled = false;
		}
	}
}
