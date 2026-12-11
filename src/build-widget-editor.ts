import { App, Notice, Setting } from 'obsidian';
import { safeImageUrl, type BuildWidgetData } from './build-widget-data';
import { getChampionIconUrl, getChampionSplashUrl, loadChampions } from './champion-picker';
import { chooseChampionSplash } from './champion-splash-picker';
import { NameSuggestModal } from './name-suggest-modal';
import { setSplashPosition } from './build-widget-view';

export class BuildWidgetEditor {
	private openForEditing = true;

	constructor(
		private readonly app: App,
		private readonly draft: BuildWidgetData,
		private readonly contentEl: HTMLElement,
		private readonly onClose: () => void,
		private readonly onSubmit: (data: BuildWidgetData) => Promise<boolean>,
	) {
		this.render();
	}

	close(): void {
		this.openForEditing = false;
		this.contentEl.empty();
		this.onClose();
	}

	private render(): void {
		const content = this.contentEl;
		content.empty();

		new Setting(content).setName('Título').addText((input) =>
			input.setValue(this.draft.title).onChange((value) => { this.draft.title = value; }),
		);
		new Setting(content).setName('Campeón').addButton((button) => {
			button.setButtonText(this.draft.champion.name || 'Elegir campeón').onClick(() => void this.pickChampion());
		});
		if (this.draft.champion.name) {
			new Setting(content).setName('Splash art').addButton((button) => {
				button.setButtonText('Elegir aspecto').onClick(async () => {
					button.buttonEl.disabled = true;
					try {
						await this.pickSplash();
					} finally {
						button.buttonEl.disabled = false;
					}
				});
			});
		}
		const splash = safeImageUrl(this.draft.splashUrl);
		if (splash) {
			const preview = content.createDiv({ cls: 'lol-build-widget-header' });
			const image = preview.createEl('img', { cls: 'lol-build-widget-splash', attr: { src: splash, alt: 'Vista previa del encuadre' } });
			setSplashPosition(image, this.draft.splashPosition);
			new Setting(content).setName('Encuadre del splash art').setDesc('Ajusta el recorte de arriba a abajo.')
				.addSlider((slider) => slider.setLimits(0, 100, 1).setValue(this.draft.splashPosition ?? 25).onChange((value) => {
					this.draft.splashPosition = value;
					setSplashPosition(image, value);
				}));
		}
		new Setting(content).setName('Posición').addDropdown((dropdown) => {
			for (const lane of new Set(['Top', 'Jungla', 'Mid', 'Bot', 'Support', this.draft.lane])) {
				dropdown.addOption(lane, lane || 'Sin posición');
			}
			dropdown.setValue(this.draft.lane).onChange((value) => { this.draft.lane = value; });
		});
		new Setting(content).addButton((button) => button.setButtonText('Cancelar').onClick(() => this.close())).addButton((button) => button.setButtonText('Guardar build').setCta().onClick(async () => {
			if (!this.draft.champion.name) {
				new Notice('Elige un campeón.');
				return;
			}
			button.buttonEl.disabled = true;
			if (!this.openForEditing) {
				return;
			}
			if (await this.onSubmit(this.draft)) {
				this.close();
			} else {
				button.buttonEl.disabled = false;
			}
		}));
	}

	private async pickChampion(): Promise<void> {
		try {
			const champions = await loadChampions();
			if (this.openForEditing) {
				new NameSuggestModal(this.app, champions, 'Busca un campeón…', (champion) => {
					const changed = this.draft.champion.name !== champion.name;
					this.draft.champion = { name: champion.name, url: getChampionIconUrl(champion) };
					if (changed || !this.draft.splashUrl) {
						this.draft.splashPosition = undefined;
						this.draft.splashUrl = getChampionSplashUrl(champion);
					}
					this.render();
				}).open();
			}
		} catch {
			new Notice('No se pudo cargar el catálogo de campeones.');
		}
	}

	private async pickSplash(): Promise<void> {
		const current = this.draft.champion;
		const isCurrent = () => this.openForEditing && this.draft.champion.name === current.name;
		try {
			const champions = await loadChampions();
			if (!isCurrent()) {
				return;
			}
			const champion = champions.find(({ name }) => name === current.name);
			if (!champion) {
				new Notice('No se encontró el campeón en el catálogo.');
				return;
			}
			await chooseChampionSplash(this.app, champion, ({ splashUrl }) => {
				if (this.draft.splashUrl !== splashUrl) {
					this.draft.splashUrl = splashUrl;
					this.draft.splashPosition = undefined;
					this.render();
				}
			}, isCurrent);
		} catch {
			new Notice('No se pudo cargar el catálogo de campeones.');
		}
	}
}
