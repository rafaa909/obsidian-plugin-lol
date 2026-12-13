import { MarkdownRenderChild, MarkdownView, Notice, Setting, type App, type Editor, type Plugin } from 'obsidian';
import { safeImageUrl } from './build-widget-data';
import { loadChampions } from './champion-picker';
import { chooseChampionSplash } from './champion-splash-picker';
import { NameSuggestModal } from './name-suggest-modal';
import { preserveScroll, replaceWidgetBlock } from './widget-block';

const language = 'lol-banner';
const fence = '```';

interface Banner {
	id: string;
	url: string;
	label: string;
	x: number;
	y: number;
	zoom: number;
}

function bannerBlock(payload: string): string {
	return `${fence}${language}\n${payload}\n${fence}`;
}

export async function insertSplashBanner(app: App, editor: Editor): Promise<void> {
	try {
		const champions = await loadChampions();
		new NameSuggestModal(app, champions, 'Busca un campeón…', (champion) => {
			void chooseChampionSplash(app, champion, (skin) => {
				const banner: Banner = {
					id: crypto.randomUUID(), url: skin.splashUrl, label: `${champion.name} · ${skin.name}`,
					x: 50, y: 25, zoom: 100,
				};
				editor.replaceSelection(`\n\n${bannerBlock(JSON.stringify(banner))}\n\n`);
			});
		}).open();
	} catch {
		new Notice('No se pudo cargar el catálogo de campeones.');
	}
}

function inRange(value: unknown, min: number, max: number, fallback: number): number {
	return typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

export function registerSplashBanner(plugin: Plugin): void {
	plugin.registerMarkdownCodeBlockProcessor(language, (source, element, context) => {
		const card = element.createDiv({ cls: 'lol-splash-banner' });
		const payload = source.trim();
		let data: Banner;
		try {
			const value = JSON.parse(payload) as Partial<Banner> | null;
			const url = typeof value?.url === 'string' ? safeImageUrl(value.url) : '';
			if (!url || typeof value?.id !== 'string' || typeof value.label !== 'string') {
				throw new Error('Banner no válido.');
			}
			data = { id: value.id, url, label: value.label, x: inRange(value.x, 0, 100, 50),
				y: inRange(value.y, 0, 100, 25), zoom: inRange(value.zoom, 100, 200, 100) };
		} catch {
			card.setText('No se pudo leer el banner.');
			return;
		}

		const child = new MarkdownRenderChild(card);
		let previous = payload;
		const frame = card.createDiv({ cls: 'lol-splash-banner-frame', attr: {
			role: 'button', tabindex: '0', title: 'Doble clic para ajustar el encuadre',
			'aria-label': 'Ajustar encuadre de ' + data.label, 'aria-expanded': 'false',
		} });
		const image = frame.createEl('img', { attr: { src: data.url, alt: data.label } });
		const controls = card.createDiv({ cls: 'lol-splash-banner-controls' });
		const preview = (settings: Banner) => {
			image.style.setProperty('--lol-banner-position', `${settings.x}% ${settings.y}%`);
			image.style.setProperty('--lol-banner-scale', String(settings.zoom / 100));
		};
		const showBanner = () => {
			preview(data);
			controls.empty();
			frame.setAttribute('aria-expanded', 'false');
		};
		const showEditor = () => {
			if (frame.getAttribute('aria-expanded') === 'true') {
				return;
			}
			const view = plugin.app.workspace.getActiveViewOfType(MarkdownView);
			const file = view?.file;
			if (!view || !file || file.path !== context.sourcePath) {
				new Notice('Abre la nota que contiene el banner para editarlo.');
				return;
			}
			const draft = { ...data };
			frame.setAttribute('aria-expanded', 'true');
			controls.empty();
			for (const [key, label, min, max] of [
				['x', 'Horizontal', 0, 100], ['y', 'Vertical', 0, 100], ['zoom', 'Zoom', 100, 200],
			] as const) {
				new Setting(controls).setName(label).addSlider((slider) => {
					slider.setLimits(min, max, 1).setValue(draft[key]).setDynamicTooltip().onChange((value) => {
						draft[key] = value;
						preview(draft);
					});
					slider.sliderEl.setAttribute('aria-label', label);
				});
			}
			const actions = controls.createDiv({ cls: 'lol-splash-banner-actions' });
			const save = actions.createEl('button', { cls: 'mod-cta', text: 'Guardar', attr: { type: 'button' } });
			const cancel = actions.createEl('button', { text: 'Cancelar', attr: { type: 'button' } });
			cancel.onclick = showBanner;
			save.onclick = async () => {
				if (view.file !== file) {
					new Notice('Vuelve a abrir la nota antes de guardar el banner.');
					return;
				}
				controls.inert = true;
				const restore = preserveScroll(card);
				try {
					const next = JSON.stringify(draft);
					await replaceWidgetBlock(view, bannerBlock(previous), bannerBlock(next), context.getSectionInfo(element)?.lineStart, true);
					previous = next;
					data = draft;
					if (card.isConnected) showBanner();
					restore(() => view.file === file);
				} catch {
					new Notice('No se pudo guardar el encuadre del banner.');
				} finally {
					controls.inert = false;
				}
			};
		};
		child.registerDomEvent(frame, 'dblclick', (event) => {
			event.preventDefault();
			event.stopPropagation();
			showEditor();
		});
		child.registerDomEvent(frame, 'keydown', (event) => {
			if (event.key === 'Enter' || event.key === ' ') {
				event.preventDefault();
				event.stopPropagation();
				showEditor();
			}
		});
		context.addChild(child);
		showBanner();
	});
}
