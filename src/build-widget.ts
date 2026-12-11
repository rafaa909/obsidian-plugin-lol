import { MarkdownRenderChild, MarkdownView, Menu, Notice, Plugin, type MarkdownPostProcessorContext } from 'obsidian';
import { decodeBuildWidgetData, type BuildWidgetData } from './build-widget-data';
import { BuildWidgetEditor } from './build-widget-editor';
import { renderBuildWidgetElement } from './build-widget-view';
import { addLeagueMenu } from './league-menu';
import { holdBuildSavePosition, preserveScroll, replaceWidgetBlock } from './widget-block';

const language = 'lol-build';
const fence = String.fromCharCode(96).repeat(3);

export function newBuildWidgetBlock(): string {
	const data: BuildWidgetData = {
		id: crypto.randomUUID(),
		title: '', champion: { name: '', url: '' }, splashUrl: '', lane: 'Top', sections: {},
	};
	return '\n\n' + renderBuildWidget(data) + '\n\n';
}

function renderBuildWidget(data: BuildWidgetData): string {
	return fence + language + '\n' + encodeURIComponent(JSON.stringify(data)) + '\n' + fence;
}

export function registerBuildWidgetEditing(plugin: Plugin): void {
	function mount(widget: HTMLElement, context: MarkdownPostProcessorContext, encoded: string, legacy = false): void {
		try {
			const data = decodeBuildWidgetData(encoded);
			context.addChild(new BuildWidgetRenderChild(plugin, context, widget, data, encoded, legacy));
		} catch {
			widget.setText('No se pudo leer la página de build.');
		}
	}

	plugin.registerMarkdownCodeBlockProcessor(language, (source, element, context) => {
		mount(element.createDiv({ cls: 'lol-build-widget' }), context, source.trim());
	});
	plugin.registerMarkdownPostProcessor((element, context) => {
		const widgets = element.matches('.lol-build-widget')
			? [element]
			: Array.from(element.querySelectorAll<HTMLElement>('.lol-build-widget'));
		for (const widget of widgets) {
			if (widget.hasClass('lol-build-widget-rendered')) {
				continue;
			}
			const section = context.getSectionInfo(widget);
			const source = !widget.hasAttribute('data-build-config') && section
				? section.text.split('\n').slice(section.lineStart, section.lineEnd + 1).join('\n')
				: '';
			const legacyBlocks = [...source.matchAll(/<div class="lol-build-widget" data-build-config="([^"]+)"><\/div>/g)];
			const encoded = widget.getAttribute('data-build-config') ??
				(legacyBlocks.length === 1 ? legacyBlocks[0]?.[1] : undefined);
			if (encoded) {
				mount(widget, context, encoded, true);
			}
		}
	});
}

class BuildWidgetRenderChild extends MarkdownRenderChild {
	private form?: BuildWidgetEditor;
	private editPanel!: HTMLElement;
	private display!: HTMLElement;
	private active = false;

	constructor(
		private readonly plugin: Plugin,
		private readonly context: MarkdownPostProcessorContext,
		element: HTMLElement,
		private readonly data: BuildWidgetData,
		private encoded: string,
		private legacy: boolean,
	) {
		super(element);
	}

	onload(): void {
		this.active = true;
		this.containerEl.addClass('lol-build-widget-rendered');
		this.display = this.containerEl.createDiv();
		this.editPanel = this.containerEl.createDiv({ cls: 'lol-build-inline-editor' });
		this.renderDisplay();
		this.registerDomEvent(this.containerEl, 'contextmenu', (event) => {
			if (this.form) {
				return;
			}
			event.preventDefault();
			event.stopPropagation();
			const menu = new Menu();
			addLeagueMenu(menu, this.plugin.app, [{
				title: 'Editar widget de build',
				icon: 'pencil',
				run: () => this.editWidget(),
			}]);
			menu.showAtMouseEvent(event);
		});
	}

	onunload(): void {
		this.active = false;
		this.form?.close();
	}

	private renderDisplay(draft?: BuildWidgetData): void {
		renderBuildWidgetElement(this.display, draft ?? this.data, this.plugin.app, {
			editing: !!draft,
			edit: () => this.editWidget(),
			onVariantEditing: (editing) => { this.editPanel.inert = editing; },
		});
	}

	private editWidget(): void {
		if (this.containerEl.querySelector('.is-editing-build-variant')) {
			new Notice('Guarda o cancela la edición de la variante antes de editar el build.');
			return;
		}
		if (this.form) {
			return;
		}
		const view = this.plugin.app.workspace.getActiveViewOfType(MarkdownView);
		const file = view?.file;
		if (!view || !file || file.path !== this.context.sourcePath) {
			new Notice('Abre la nota que contiene este widget para editarlo.');
			return;
		}
		const draft = structuredClone(this.data);
		const restoreScroll = preserveScroll(this.containerEl);
		this.form = new BuildWidgetEditor(this.plugin.app, draft, this.editPanel, () => {
			this.form = undefined;
			this.editPanel.inert = false;
			if (this.active) {
				this.renderDisplay();
			}
		}, async (data) => {
			this.display.inert = true;
			this.editPanel.inert = true;
			try {
				return await this.saveBuild(view, data);
			} finally {
				this.display.inert = false;
				this.editPanel.inert = false;
			}
		});
		this.renderDisplay(draft);
		restoreScroll(() => view.file === file);
	}

	private async saveBuild(view: MarkdownView, data: BuildWidgetData): Promise<boolean> {
		if (view.file?.path !== this.context.sourcePath) {
			new Notice('Vuelve a abrir la nota antes de guardar el build.');
			return false;
		}
		const markup = this.legacy
			? '<div class="lol-build-widget" data-build-config="' + this.encoded + '"></div>'
			: fence + language + '\n' + this.encoded + '\n' + fence;
		const sectionInfo = this.context.getSectionInfo(this.containerEl);
		const updated = { ...structuredClone(data), id: data.id ?? crypto.randomUUID() };
		const file = view.file;
		const finishScroll = holdBuildSavePosition(this.containerEl, () => view.file === file);
		try {
			await replaceWidgetBlock(view, markup, renderBuildWidget(updated), sectionInfo?.lineStart, true);
			this.encoded = encodeURIComponent(JSON.stringify(updated));
			this.legacy = false;
			Object.assign(this.data, updated);
			finishScroll(true);
			return true;
		} catch {
			finishScroll(false);
			new Notice('No se pudo guardar el build. Comprueba que el bloque sigue en la nota.');
			return false;
		}
	}
}
