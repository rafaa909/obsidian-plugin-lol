import { Plugin } from 'obsidian';
import { registerBuildWidgetEditing } from './build-widget';
import { registerEditorMenu } from './editor-menu';
import { registerEmojiPreview } from './emoji-preview';
import { registerLeagueMenuIcon } from './league-menu';
import { registerRunePageEditing } from './rune-picker';
import { registerRuneWidget } from './rune-widget';
import { LolSlashSuggest } from './slash-suggest';
import { registerSkillWidget } from './skill-widget';
import { registerTierListWidget } from './tier-list-widget';
import { registerWidgetRibbon } from './widget-ribbon';

export default class LeagueOfLegendsPlugin extends Plugin {
	onload() {
		registerLeagueMenuIcon(this);
		registerWidgetRibbon(this);
		registerEditorMenu(this);
		registerEmojiPreview(this);
		registerRunePageEditing(this);
		registerRuneWidget(this);
		registerBuildWidgetEditing(this);
		registerSkillWidget(this);
		registerTierListWidget(this);
		this.registerEditorSuggest(new LolSlashSuggest(this.app));
	}
}
