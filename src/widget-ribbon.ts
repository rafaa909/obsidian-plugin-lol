import { MarkdownView, Modal, Notice, Plugin, setIcon } from 'obsidian';
import { newBuildWidgetBlock } from './build-widget';
import { registerExcalidrawAssets } from './excalidraw-assets';
import { LEAGUE_ICON_ID } from './league-menu';
import { newRunePageBlock } from './rune-widget';
import { newSkillWidgetBlock } from './skill-widget';
import { newTierListBlock } from './tier-list-widget';

const widgets = [
	{ name: 'Página de build', icon: 'layout-grid', create: newBuildWidgetBlock },
	{ name: 'Página de runas', icon: 'sparkles', create: newRunePageBlock },
	{ name: 'Orden de habilidades', icon: 'list-ordered', create: newSkillWidgetBlock },
	{ name: 'Tier list de campeones', icon: 'layers', create: newTierListBlock },
];

export function registerWidgetRibbon(plugin: Plugin): void {
	const openExcalidrawPicker = registerExcalidrawAssets(plugin);
	let picker: Modal | undefined;
	plugin.register(() => picker?.close());
	plugin.addRibbonIcon(LEAGUE_ICON_ID, 'Insertar Widget', () => {
		picker?.close();
		if (openExcalidrawPicker()) return;
		const view = plugin.app.workspace.getActiveViewOfType(MarkdownView);
		const file = view?.file;
		const editor = file && view.getMode() === 'source' ? view.editor : undefined;
		const modal = new Modal(plugin.app).setTitle('Insertar widget');
		picker = modal;
		modal.onClose = () => {
			modal.contentEl.empty();
			if (picker === modal) {
				picker = undefined;
			}
		};

		if (!editor) {
			modal.contentEl.createEl('p', { text: 'Abre una nota en modo edición para insertar un widget.' });
		}
		const grid = modal.contentEl.createDiv({ cls: 'lol-widget-picker-grid' });
		for (const { name, icon, create } of widgets) {
			const button = grid.createEl('button', { cls: 'lol-widget-picker-option', attr: { type: 'button' } });
			const symbol = button.createSpan({ attr: { 'aria-hidden': 'true' } });
			setIcon(symbol, icon);
			button.createSpan({ text: name });
			button.disabled = !editor;
			button.onclick = () => {
				if (!editor || !view || view.file !== file || view.getMode() !== 'source') {
					new Notice('Abre una nota en modo edición para insertar el widget.');
					return;
				}
				modal.close();
				editor.replaceSelection(create());
			};
		}
		modal.open();
	});
}
