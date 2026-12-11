import { addIcon, type App, type Menu, type MenuItem, Modal, type Plugin, removeIcon, Setting } from 'obsidian';

export const LEAGUE_ICON_ID = 'lol-plugin-emblem';
const title = 'League of Legends';

// The supplied emblem, simplified for the menu and tinted by the active theme.
const emblem = `<g transform="translate(-8 -3) scale(0.094)" fill="none" stroke="currentColor"
	stroke-width="57" stroke-linecap="round" stroke-linejoin="round">
	<path d="M276 112H538V936H1054L936 1068H234L370 917V214Z"/>
	<path d="M632 183C876 181 1074 375 1074 610C1074 700 1037 781 981 843"/>
	<path d="M284 331C212 408 174 500 174 607C174 708 214 800 283 873"/>
</g>`;

export interface LeagueMenuAction {
	title: string;
	icon: string;
	run: () => void;
}

export function registerLeagueMenuIcon(plugin: Plugin): void {
	addIcon(LEAGUE_ICON_ID, emblem);
	plugin.register(() => removeIcon(LEAGUE_ICON_ID));
}

export function addLeagueMenu(menu: Menu, app: App, actions: readonly LeagueMenuAction[]): void {
	menu.setUseNativeMenu(false);
	menu.addItem((item) => {
		item.setTitle(title).setIcon(LEAGUE_ICON_ID).setSection('insert');
		// Submenus are available at runtime in Obsidian, but are absent from its public typings.
		const submenu = (item as MenuItem & { setSubmenu?(): Menu }).setSubmenu?.();
		if (submenu) {
			for (const action of actions) {
				submenu.addItem((entry) => entry.setTitle(action.title).setIcon(action.icon).onClick(action.run));
			}
			return;
		}

		item.onClick(() => {
			const modal = new Modal(app).setTitle(title);
			for (const action of actions) {
				new Setting(modal.contentEl).addButton((button) => {
					button.setButtonText(action.title).onClick(() => {
						modal.close();
						action.run();
					});
				});
			}
			modal.open();
		});
	});
}
