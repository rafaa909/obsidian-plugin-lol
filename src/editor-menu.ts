import type { App, Editor, Plugin } from 'obsidian';
import { centerIconAction, getClickedIcon } from './center-icon';
import { openChampionAbilityPicker } from './champion-ability-picker';
import { openChampionPicker } from './champion-picker';
import { openChampionSplashPicker } from './champion-splash-picker';
import { openItemPicker } from './item-picker';
import { addLeagueMenu, type LeagueMenuAction } from './league-menu';
import { openRuneIconPicker } from './rune-icon-picker';
import { NameSuggestModal } from './name-suggest-modal';
import { positionIcons, rankIcons } from './rank-position-icons';
import { newRunePageBlock } from './rune-widget';
import { openSummonerPicker } from './summoner-picker';
import { insertSplashBanner } from './splash-banner';

const actions: ReadonlyArray<{
	title: string;
	icon: string;
	open: (app: App, editor: Editor) => void | Promise<void>;
}> = [
	{ title: 'Insertar icono de campeón', icon: 'image', open: openChampionPicker },
	{ title: 'Insertar splash art', icon: 'image', open: openChampionSplashPicker },
	{ title: 'Insertar banner de campeón', icon: 'image', open: insertSplashBanner },
	{ title: 'Insertar habilidad de campeón', icon: 'zap', open: openChampionAbilityPicker },
	{ title: 'Insertar icono de objeto', icon: 'package', open: openItemPicker },
	{ title: 'Insertar icono de hechizo de invocador', icon: 'zap', open: openSummonerPicker },
	{ title: 'Insertar icono de runa', icon: 'image', open: openRuneIconPicker },
	{ title: 'Insertar emblema de rango', icon: 'award', open: (app, editor) => openRankPositionPicker(app, editor, 'elo') },
	{ title: 'Insertar icono de posición', icon: 'map-pin', open: (app, editor) => openRankPositionPicker(app, editor, 'position') },
	{ title: 'Configurar runas', icon: 'sparkles', open: (_app, editor) => editor.replaceSelection(newRunePageBlock()) },
];

function openRankPositionPicker(app: App, editor: Editor, kind: 'elo' | 'position'): void {
	const icons: Array<{ name: string; id: string; url: string }> = kind === 'elo' ? rankIcons : positionIcons;
	new NameSuggestModal(app, icons, 'Busca por nombre…', ({ name, url }) => {
		editor.replaceSelection(`![${name}](${url})`);
	}, (icon) => icon.url, (icon) => [icon.id]).open();
}

export function registerEditorMenu(plugin: Plugin): void {
	let clickedOffset: number | undefined;
	plugin.registerDomEvent(document, 'contextmenu', (event) => {
		clickedOffset = getClickedIcon(event);
		queueMicrotask(() => { clickedOffset = undefined; });
	}, true);
	plugin.registerEvent(plugin.app.workspace.on('editor-menu', (menu, editor) => {
		const center = centerIconAction(editor, clickedOffset);
		const entries: LeagueMenuAction[] = actions.map(({ title, icon, open }) => ({
			title,
			icon,
			run: () => void open(plugin.app, editor),
		}));
		if (center) entries.unshift(center);
		addLeagueMenu(menu, plugin.app, entries);
	}));
}
