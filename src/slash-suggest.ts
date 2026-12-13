import {
	App,
	Editor,
	EditorPosition,
	EditorSuggest,
	EditorSuggestContext,
	EditorSuggestTriggerInfo,
	Notice,
	TFile,
} from 'obsidian';
import {
	getChampionEmojiUrl,
	getChampionIconUrl,
	loadChampions,
	type Champion,
} from './champion-picker';
import { openChampionAbilityPicker } from './champion-ability-picker';
import { openChampionSplashPicker } from './champion-splash-picker';
import { loadItems, type GameItem } from './item-picker';
import { loadRuneStyles, RUNE_IMAGE_CDN } from './rune-data';
import { insertSplashBanner } from './splash-banner';
import { positionIcons, rankIcons } from './rank-position-icons';
import { cropRankImage } from './rank-image-preview';
import { loadSummonerSpells, type SummonerSpell } from './summoner-picker';

interface SlashCommand {
	id: string;
	label: string;
	detail: string;
}

interface SlashAssetSuggestion {
	label: string;
	detail: string;
	insert: string;
	thumbnail?: string;
	open?: (app: App, editor: Editor) => void;
}

const SLASH_COMMANDS: SlashCommand[] = [
	{ id: 'champion', label: '/champion', detail: 'Insertar icono cuadrado de campeón' },
	{ id: 'full', label: '/full', detail: 'Insertar icono completo de campeón' },
	{ id: 'splash', label: '/splash', detail: 'Insertar splash art de campeón y aspecto' },
	{ id: 'banner', label: '/banner', detail: 'Insertar banner de campeón' },
	{ id: 'emoji', label: '/emoji', detail: 'Insertar emoji de campeón' },
	{ id: 'ability', label: '/ability', detail: 'Insertar habilidad de campeón' },
	{ id: 'ability-emoji', label: '/ability-emoji', detail: 'Insertar habilidad como emoji' },
	{ id: 'item', label: '/item', detail: 'Insertar icono de objeto' },
	{ id: 'rune', label: '/rune', detail: 'Insertar icono de runa' },
	{ id: 'spell', label: '/spell', detail: 'Insertar hechizo de invocador' },
	{ id: 'elo', label: '/elo', detail: 'Insertar emblema de rango' },
	{ id: 'position', label: '/position', detail: 'Insertar icono de posición' },
];

export class LolSlashSuggest extends EditorSuggest<SlashAssetSuggestion> {
	constructor(app: App) {
		super(app);
		this.limit = 20;
	}

	onTrigger(
		cursor: EditorPosition,
		editor: Editor,
		_file: TFile | null,
	): EditorSuggestTriggerInfo | null {
		const line = editor.getLine(cursor.line);
		const beforeCursor = line.slice(0, cursor.ch);
		const match = /(?:^|\s)(\/[^\n]*)$/.exec(beforeCursor);
		if (!match) {
			return null;
		}
		const token = match[1] ?? '';
		const startCh = beforeCursor.length - token.length;
		return {
			start: { line: cursor.line, ch: startCh },
			end: cursor,
			query: token.slice(1),
		};
	}

	async getSuggestions(context: EditorSuggestContext): Promise<SlashAssetSuggestion[]> {
		const [command, ...rest] = context.query.trim().split(/\s+/);
		const search = rest.join(' ').trim();

		if (!command) {
			return SLASH_COMMANDS.map(toCommandSuggestion);
		}

		const commandMatch =
			SLASH_COMMANDS.find((candidate) => candidate.id === command) ??
			SLASH_COMMANDS.find((candidate) => candidate.id.startsWith(command));
		if (!commandMatch) {
			return SLASH_COMMANDS.filter((candidate) =>
				candidate.id.includes(command),
			).map(toCommandSuggestion);
		}

		if (commandMatch.id === 'elo' || commandMatch.id === 'position') {
			return rankPositionSuggestions(commandMatch.id, search, false);
		}
		if (!search && commandMatch.id !== 'emoji') {
			return [toCommandSuggestion(commandMatch)];
		}

		try {
			switch (commandMatch.id) {
				case 'champion':
				case 'full':
					return championSuggestions(
						await loadChampions(),
						search,
						commandMatch.id === 'full' ? 'full' : 'icon',
					);
				case 'splash':
					return [toCommandSuggestion(commandMatch)];
				case 'emoji':
					return await emojiSuggestions(search);
				case 'item':
					return itemSuggestions(await loadItems('es_ES'), search);
				case 'rune':
					return runeSuggestions(await loadRuneStyles(), search);
				case 'spell':
					return spellSuggestions(await loadSummonerSpells(), search);
				default:
					return [toCommandSuggestion(commandMatch)];
			}
		} catch (error) {
			console.error('No se pudieron cargar las sugerencias de slash.', error);
			new Notice('No se pudieron cargar los iconos. Comprueba tu conexión a internet.');
			return [];
		}
	}

	renderSuggestion(suggestion: SlashAssetSuggestion, element: HTMLElement): void {
		element.addClass('lol-slash-suggestion');
		if (suggestion.thumbnail) {
			const image = element.createEl('img', { cls: 'lol-slash-thumbnail' });
			image.src = suggestion.thumbnail;
			cropRankImage(image, suggestion.thumbnail);
			image.alt = '';
		}
		const text = element.createDiv({ cls: 'lol-slash-suggestion-text' });
		text.createDiv({ text: suggestion.label, cls: 'lol-slash-suggestion-label' });
		text.createDiv({ text: suggestion.detail, cls: 'lol-slash-suggestion-detail' });
	}

	selectSuggestion(
		suggestion: SlashAssetSuggestion,
		_event: MouseEvent | KeyboardEvent,
	): void {
		if (!this.context) {
			return;
		}
		const context = this.context;
		if (suggestion.open) {
			context.editor.replaceRange('', context.start, context.end);
			suggestion.open(this.app, context.editor);
			return;
		}
		const startOffset = context.editor.posToOffset(context.start);
		context.editor.replaceRange(suggestion.insert, context.start, context.end);
		context.editor.setCursor(context.editor.offsetToPos(startOffset + suggestion.insert.length));
	}
}

function toCommandSuggestion(command: SlashCommand): SlashAssetSuggestion {
	return {
		label: command.label,
		detail: command.detail,
		insert: command.label,
		open: getCommandOpener(command.id),
	};
}

function getCommandOpener(
	command: string,
): ((app: App, editor: Editor) => void) | undefined {
	switch (command) {
		case 'ability':
			return (app, editor) => void openChampionAbilityPicker(app, editor);
		case 'ability-emoji':
			return (app, editor) => void openChampionAbilityPicker(app, editor, true);
		case 'splash':
			return (app, editor) => void openChampionSplashPicker(app, editor);
		case 'banner':
			return (app, editor) => void insertSplashBanner(app, editor);
		default:
			return undefined;
	}
}

function championSuggestions(
	champions: Champion[],
	search: string,
	kind: 'icon' | 'full' | 'emoji',
): SlashAssetSuggestion[] {
	return champions
		.filter((champion) => champion.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()))
		.slice(0, 20)
		.map((champion) => {
			const icon = getChampionIconUrl(champion);
			if (kind === 'emoji') {
				const url = getChampionEmojiUrl(champion);
				return {
					label: champion.name,
					detail: 'Emoji de campeón',
					thumbnail: url,
					insert: `<img src="${url}" class="lol-champion-emoji" alt="${escapeHtml(champion.name)}">`,
				};
			}
			return {
				label: champion.name,
				detail: kind === 'full' ? 'Icono completo' : 'Icono cuadrado',
				thumbnail: icon,
				insert: `![${champion.name}](${icon})`,
			};
		});
}

function itemSuggestions(items: GameItem[], search: string): SlashAssetSuggestion[] {
	const normalized = search.toLocaleLowerCase();
	return items
		.filter((item) => item.name.toLocaleLowerCase().includes(normalized))
		.slice(0, 20)
		.map((item) => ({
			label: item.name,
			detail: 'Objeto',
			thumbnail: item.iconUrl,
			insert: `![${item.name}](${item.iconUrl})`,
		}));
}

function runeSuggestions(
	styles: Awaited<ReturnType<typeof loadRuneStyles>>,
	search: string,
): SlashAssetSuggestion[] {
	const normalized = search.toLocaleLowerCase();
	const runes = styles.flatMap((style) => style.slots.flatMap((slot) => slot.runes));
	const unique = [...new Map(runes.map((rune) => [rune.id, rune])).values()];
	return unique
		.filter((rune) => rune.name.toLocaleLowerCase().includes(normalized))
		.slice(0, 20)
		.map((rune) => ({
			label: rune.name,
			detail: 'Runa',
			thumbnail: `${RUNE_IMAGE_CDN}/${rune.icon}`,
			insert: `![${rune.name}](${RUNE_IMAGE_CDN}/${rune.icon})`,
		}));
}

function spellSuggestions(
	spells: SummonerSpell[],
	search: string,
): SlashAssetSuggestion[] {
	const normalized = search.toLocaleLowerCase();
	return spells
		.filter((spell) => spell.name.toLocaleLowerCase().includes(normalized))
		.map((spell) => ({
			label: spell.name,
			detail: 'Hechizo de invocador',
			thumbnail: `https://ddragon.leagueoflegends.com/cdn/16.23.1/img/spell/${spell.image}`,
			insert: `![${spell.name}](https://ddragon.leagueoflegends.com/cdn/16.23.1/img/spell/${spell.image})`,
		}));
}

async function emojiSuggestions(search: string): Promise<SlashAssetSuggestion[]> {
	const searchParts = search.trim().split(/\s+/);
	const categoryToken = searchParts[0]?.toLocaleLowerCase();
	if (categoryToken === 'elo' || categoryToken === 'rank' || categoryToken === 'rango') {
		return rankPositionSuggestions('elo', searchParts.slice(1).join(' '), true);
	}
	if (['position', 'posición', 'posicion', 'role', 'rol'].includes(categoryToken ?? '')) {
		return rankPositionSuggestions('position', searchParts.slice(1).join(' '), true);
	}
	const categories = [
		'champion',
		'campeon',
		'rune',
		'runa',
		'item',
		'objeto',
		'spell',
		'hechizo',
	];
	const category = categories.includes(categoryToken ?? '') ? categoryToken : undefined;
	const query = category ? searchParts.slice(1).join(' ') : search;
	const normalized = query.toLocaleLowerCase();
	const [champions, items, runeStyles, spells] = await Promise.all([
		loadChampions(),
		loadItems('es_ES'),
		loadRuneStyles(),
		loadSummonerSpells(),
	]);

	const suggestions: SlashAssetSuggestion[] = !category && normalized ? [
		...rankPositionSuggestions('elo', normalized, true),
		...rankPositionSuggestions('position', normalized, true),
	] : [];
	if (!category || ['champion', 'campeon'].includes(category)) {
		suggestions.push(
			...champions
				.filter((champion) => champion.name.toLocaleLowerCase().includes(normalized))
				.map((champion) =>
					toEmojiSuggestion(
						champion.name,
						'Campeón',
						getChampionEmojiUrl(champion),
					),
				),
		);
	}

	if (!category || ['item', 'objeto'].includes(category)) {
		suggestions.push(
			...items
				.filter((item) => item.name.toLocaleLowerCase().includes(normalized))
				.map((item) =>
					toEmojiSuggestion(
						item.name,
						'Objeto',
						item.iconUrl,
					),
				),
		);
	}

	if (!category || ['rune', 'runa'].includes(category)) {
		const runes = runeStyles.flatMap((style) =>
			style.slots.flatMap((slot) => slot.runes),
		);
		suggestions.push(
			...runes
				.filter((rune) => rune.name.toLocaleLowerCase().includes(normalized))
				.map((rune) =>
					toEmojiSuggestion(rune.name, 'Runa', `${RUNE_IMAGE_CDN}/${rune.icon}`),
				),
		);
	}

	if (!category || ['spell', 'hechizo'].includes(category)) {
		suggestions.push(
			...spells
				.filter((spell) => spell.name.toLocaleLowerCase().includes(normalized))
				.map((spell) =>
					toEmojiSuggestion(
						spell.name,
						'Hechizo',
						`https://ddragon.leagueoflegends.com/cdn/16.23.1/img/spell/${spell.image}`,
					),
				),
		);
	}

	return suggestions.slice(0, 20);
}

function rankPositionSuggestions(kind: 'elo' | 'position', query: string, emoji: boolean): SlashAssetSuggestion[] {
	const icons = kind === 'elo' ? rankIcons : positionIcons;
	const detail = kind === 'elo' ? 'Rango' : 'Posición';
	const term = query.toLocaleLowerCase();
	return icons.filter(({ name, id }) => name.toLocaleLowerCase().includes(term) || id.includes(term))
		.map(({ name, url }) => emoji ? toEmojiSuggestion(name, detail, url) : {
			label: name, detail, thumbnail: url, insert: `![${name}](${url})`,
		});
}

function toEmojiSuggestion(
	name: string,
	category: string,
	url: string,
): SlashAssetSuggestion {
	return {
		label: name,
		detail: `${category} · emoji`,
		thumbnail: url,
		insert: `<img src="${url}" class="lol-inline-emoji" alt="${escapeHtml(name)}">`,
	};
}

function escapeHtml(value: string): string {
	return value
		.replace(/&/g, '&amp;')
		.replace(/"/g, '&quot;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;');
}
