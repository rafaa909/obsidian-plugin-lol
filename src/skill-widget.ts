import { MarkdownRenderChild, MarkdownView, Notice, Plugin, type MarkdownPostProcessorContext } from 'obsidian';
import { renderSkills } from './build-widget-view';
import { preserveScroll, replaceWidgetBlock } from './widget-block';
import { renderWidgetTitle } from './widget-title';

const language = 'lol-skills';
const fence = String.fromCharCode(96).repeat(3);

function skillBlock(payload: string): string {
	return fence + language + '\n' + payload + '\n' + fence;
}

export function newSkillWidgetBlock(): string {
	return '\n\n' + skillBlock(JSON.stringify({ id: crypto.randomUUID(), skills: [] })) + '\n\n';
}

export function registerSkillWidget(plugin: Plugin): void {
	plugin.registerMarkdownCodeBlockProcessor(language, (source, element, context) => {
		context.addChild(new SkillWidget(plugin, element.createDiv({ cls: 'lol-skill-widget' }), context, source.trim()));
	});
}

class SkillWidget extends MarkdownRenderChild {
	constructor(
		private readonly plugin: Plugin,
		element: HTMLElement,
		private readonly context: MarkdownPostProcessorContext,
		private payload: string,
	) {
		super(element);
	}

	onload(): void {
		let data: { id: string; title: string; skills: string[] };
		try {
			const parsed: unknown = JSON.parse(this.payload);
			if (!parsed || typeof parsed !== 'object' || !('id' in parsed) || typeof parsed.id !== 'string' ||
				!('skills' in parsed) || !Array.isArray(parsed.skills) ||
				!parsed.skills.every((skill: unknown) => typeof skill === 'string' && /^(?:[QWER])?$/.test(skill))) {
				throw new Error('Configuración de habilidades no válida.');
			}
			const skills = parsed.skills as string[];
			const title = 'title' in parsed && typeof parsed.title === 'string' ? parsed.title : 'Orden de habilidades';
			data = { id: parsed.id, title, skills: Array.from({ length: 18 }, (_, index) => skills[index] ?? '') };
		} catch {
			this.containerEl.createEl('p', { text: 'No se pudo leer el orden de habilidades.' });
			return;
		}

		const heading = this.containerEl.createDiv({ cls: 'lol-widget-title' });
		const table = this.containerEl.createDiv();
		const actions = this.containerEl.createDiv({ cls: 'lol-skill-actions' });
		const showTable = () => {
			renderWidgetTitle(heading, data.title);
			table.empty();
			actions.empty();
			renderSkills(table, data.skills);
			actions.createEl('button', { text: 'Editar', attr: { type: 'button' } }).onclick = showEditor;
		};
		const showEditor = () => {
			table.empty();
			actions.empty();
			const draft = [...data.skills];
			let title = data.title;
			const save = actions.createEl('button', { text: 'Guardar orden', cls: 'mod-cta', attr: { type: 'button' } });
			const cancel = actions.createEl('button', { text: 'Cancelar', attr: { type: 'button' } });
			save.disabled = true;
			let saving = false;
			const updateSave = () => {
				save.disabled = title.trim() === data.title && draft.every((value, position) => value === data.skills[position]);
			};
			const titleInput = renderWidgetTitle(heading, title, (value) => {
				title = value;
				updateSave();
			});
			renderSkills(table, draft, (index, skill) => {
				if (!saving) {
					draft[index] = draft[index] === skill ? '' : skill;
					updateSave();
				}
			});
			cancel.onclick = showTable;
			save.onclick = () => void store(draft, title.trim(), (pending) => {
				saving = pending;
				save.disabled = pending;
				cancel.disabled = pending;
				if (titleInput) {
					titleInput.disabled = pending;
				}
			});
		};
		const store = async (draft: string[], title: string, setSaving: (pending: boolean) => void): Promise<void> => {
			const view = this.plugin.app.workspace.getActiveViewOfType(MarkdownView);
			if (!view || view.file?.path !== this.context.sourcePath) {
				new Notice('Abre la nota que contiene la tabla para guardar el orden.');
				return;
			}
			const lineStart = this.context.getSectionInfo(this.containerEl)?.lineStart;
			setSaving(true);
			const restoreScroll = preserveScroll(this.containerEl);
			try {
				const next = JSON.stringify({ ...data, title, skills: draft });
				await replaceWidgetBlock(view, skillBlock(this.payload), skillBlock(next), lineStart);
				this.payload = next;
				data.skills = draft;
				data.title = title;
				if (this.containerEl.isConnected) {
					showTable();
				}
				restoreScroll(() => view.file?.path === this.context.sourcePath);
			} catch {
				new Notice('No se pudo guardar el orden. Comprueba que la tabla sigue en la nota.');
				setSaving(false);
			}
		};
		showTable();
	}
}
