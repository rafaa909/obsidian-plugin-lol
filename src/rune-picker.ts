import {
	MarkdownPostProcessorContext,
	MarkdownRenderChild,
	MarkdownView,
	Menu,
	Notice,
	Plugin,
} from 'obsidian';
import { loadRuneStyles } from './rune-data';
import { readRunePageSelection, RuneGridEditor } from './rune-grid-modal';
import { addLeagueMenu } from './league-menu';
import { preserveScroll, replaceWidgetBlock } from './widget-block';
import { newRunePageBlock } from './rune-widget';

interface RunePageSourceRange {
	start: number;
	end: number;
	line: number;
}

const RUNE_PAGE_OPEN_TAG = '<div class="lol-rune-page-output">';

export function registerRunePageEditing(plugin: Plugin): void {
	const standalonePage = '.lol-rune-page-output:not(.lol-build-rune-page, .lol-rune-widget)';
	plugin.registerMarkdownPostProcessor((element, context) => {
		const pages = [
			...(element.matches(standalonePage) ? [element] : []),
			...Array.from(element.querySelectorAll<HTMLElement>(standalonePage)),
		];
		for (const page of pages) {
			if (!page.querySelector(':scope > .lol-rune-inline-toolbar')) {
				context.addChild(new RunePageWidget(plugin, context, page));
			}
		}
	});
}

class RunePageWidget extends MarkdownRenderChild {
	private editButton!: HTMLButtonElement;
	private form!: HTMLElement;
	private toolbar!: HTMLElement;
	private active = false;
	private readonly handleContextMenu = (event: MouseEvent): void => {
		event.preventDefault();
		event.stopPropagation();
		const menu = new Menu();
		addLeagueMenu(menu, this.plugin.app, [{
			title: 'Editar página de runas',
			icon: 'pencil',
			run: () => void this.editPage(),
		}]);
		menu.showAtMouseEvent(event);
	};

	constructor(
		private readonly plugin: Plugin,
		private readonly context: MarkdownPostProcessorContext,
		element: HTMLElement,
	) {
		super(element);
	}

	onload(): void {
		this.active = true;
		this.toolbar = this.containerEl.createDiv({ cls: 'lol-rune-inline-toolbar' });
		this.editButton = this.toolbar.createEl('button', { text: 'Editar', attr: { type: 'button', 'aria-label': 'Editar página de runas' } });
		this.form = this.containerEl.createDiv({ cls: 'lol-rune-inline-editor' });
		this.form.hidden = true;
		this.registerDomEvent(this.editButton, 'click', () => void this.editPage());
		this.registerDomEvent(this.containerEl, 'contextmenu', this.handleContextMenu);
	}

	onunload(): void {
		this.active = false;
		this.containerEl.removeClass('is-editing');
		this.toolbar?.remove();
		this.form?.remove();
	}

	private async editPage(): Promise<void> {
		if (!this.form.hidden || this.editButton.disabled) {
			return;
		}
		const view = this.plugin.app.workspace.getActiveViewOfType(MarkdownView);
		const file = view?.file;
		if (!view || !file || file.path !== this.context.sourcePath) {
			new Notice('Abre la nota que contiene esta página de runas para editarla.');
			return;
		}

		this.editButton.disabled = true;
		try {
			const section = this.context.getSectionInfo(this.containerEl);
			const [styles, source] = await Promise.all([
				loadRuneStyles(),
				view.getMode() === 'source' ? view.editor.getValue() : this.plugin.app.vault.cachedRead(file),
			]);
			if (!this.active || view.file !== file) {
				return;
			}
			const lineStart = section?.lineStart ?? 0;
			const approximateOffset = source.split('\n').slice(0, lineStart).join('\n').length + (lineStart ? 1 : 0);
			const page = findRunePageSourceRange(source, section?.text ?? '', lineStart, section?.lineEnd ?? 0, approximateOffset);
			const previous = source.slice(page.start, page.end);
			const selection = readRunePageSelection(this.containerEl, styles);
			const grid = new RuneGridEditor(this.form, styles, selection, async (output) => {
				if (view.file !== file) {
					throw new Error('La nota activa ha cambiado.');
				}
				const restoreScroll = preserveScroll(this.containerEl);
				await replaceWidgetBlock(view, previous, newRunePageBlock(output).trim(), page.line);
				restoreScroll(() => view.file === file);
			}, () => this.closeEditor(), true);
			grid.renderGrid();
			this.form.hidden = false;
			this.containerEl.addClass('is-editing');
		} catch (error) {
			console.error('No se pudo abrir la página de runas para editarla.', error);
			new Notice('No se pudo abrir el editor de esta página de runas.');
		} finally {
			this.editButton.disabled = false;
		}
	}

	private closeEditor(): void {
		this.form.empty();
		this.form.hidden = true;
		this.containerEl.removeClass('is-editing');
	}
}

function findRunePageSourceRange(
	source: string,
	sectionText: string,
	lineStart: number,
	lineEnd: number,
	approximateOffset: number,
): RunePageSourceRange {
	const sectionPages = findRunePageSourceRanges(sectionText);
	if (sectionPages.length === 1) {
		const sectionPage = sectionPages[0]!;
		const pageMarkup = sectionText.slice(sectionPage.start, sectionPage.end);
		const pageOffset = findClosestOccurrence(source, pageMarkup, approximateOffset);
		if (pageOffset >= 0) {
			return {
				start: pageOffset,
				end: pageOffset + pageMarkup.length,
				line: source.slice(0, pageOffset).split('\n').length - 1,
			};
		}
	}

	const pages = findRunePageSourceRanges(source);
	const pagesInRange = pages.filter((page) => page.line >= lineStart && page.line <= lineEnd);
	if (pagesInRange.length === 1) {
		return pagesInRange[0]!;
	}
	if (pagesInRange.length > 1) {
		return pagesInRange.reduce((closest, page) =>
			Math.abs(page.line - lineStart) < Math.abs(closest.line - lineStart)
				? page
				: closest,
		);
	}
	if (pages.length === 1) {
		return pages[0]!;
	}
	throw new Error('No se pudo identificar una única página de runas en la nota.');
}

function findClosestOccurrence(source: string, search: string, approximateOffset: number): number {
	let closestOffset = -1;
	let closestDistance = Number.POSITIVE_INFINITY;
	let offset = source.indexOf(search);
	while (offset >= 0) {
		const distance = Math.abs(offset - approximateOffset);
		if (distance < closestDistance) {
			closestOffset = offset;
			closestDistance = distance;
		}
		offset = source.indexOf(search, offset + 1);
	}
	return closestOffset;
}

function findRunePageSourceRanges(source: string): RunePageSourceRange[] {
	const pages: RunePageSourceRange[] = [];
	let searchFrom = 0;
	while (true) {
		const start = source.indexOf(RUNE_PAGE_OPEN_TAG, searchFrom);
		if (start < 0) {
			return pages;
		}

		const tags = /<\/?div\b[^>]*>/gi;
		tags.lastIndex = start;
		let depth = 0;
		let end = -1;
		let match: RegExpExecArray | null;
		while ((match = tags.exec(source)) !== null) {
			if (match[0].startsWith('</')) {
				depth--;
			} else {
				depth++;
			}
			if (depth === 0) {
				end = tags.lastIndex;
				break;
			}
		}

		if (end < 0) {
			throw new Error('El bloque de runas de la nota está incompleto.');
		}
		pages.push({
			start,
			end,
			line: source.slice(0, start).split('\n').length - 1,
		});
		searchFrom = end;
	}
}
