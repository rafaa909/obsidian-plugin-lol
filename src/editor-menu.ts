import type { App, Editor, Plugin } from 'obsidian';
import { openChampionAbilityPicker } from './champion-ability-picker';
import { openChampionPicker } from './champion-picker';
import { openChampionSplashPicker } from './champion-splash-picker';
import { openItemPicker } from './item-picker';
import { addLeagueMenu } from './league-menu';
import { openRuneIconPicker } from './rune-icon-picker';
import { newRunePageBlock } from './rune-widget';
import { openSummonerPicker } from './summoner-picker';

const actions: ReadonlyArray<{
	title: string;
	icon: string;
	open: (app: App, editor: Editor) => void | Promise<void>;
}> = [
	{ title: 'Insertar icono de campeón', icon: 'image', open: openChampionPicker },
	{ title: 'Insertar splash art', icon: 'image', open: openChampionSplashPicker },
	{ title: 'Insertar habilidad de campeón', icon: 'zap', open: openChampionAbilityPicker },
	{ title: 'Insertar icono de objeto', icon: 'package', open: openItemPicker },
	{ title: 'Insertar icono de hechizo de invocador', icon: 'zap', open: openSummonerPicker },
	{ title: 'Insertar icono de runa', icon: 'image', open: openRuneIconPicker },
	{ title: 'Configurar runas', icon: 'sparkles', open: (_app, editor) => editor.replaceSelection(newRunePageBlock()) },
];

export function registerEditorMenu(plugin: Plugin): void {
	plugin.registerEvent(plugin.app.workspace.on('editor-menu', (menu, editor) => {
		addLeagueMenu(menu, plugin.app, actions.map(({ title, icon, open }) => ({
			title,
			icon,
			run: () => void open(plugin.app, editor),
		})));
	}));
}
