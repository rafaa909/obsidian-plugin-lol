import { Plugin } from 'obsidian';
import { registerBuildWidgetEditing } from './build-widget';
import { registerEditorMenu } from './editor-menu';
import { registerEmojiPreview } from './emoji-preview';
import { registerLeagueMenuIcon } from './league-menu';
import { registerRankImagePreview } from './rank-image-preview';
import { registerRunePageEditing } from './rune-picker';
import { registerRuneWidget } from './rune-widget';
import { LolSlashSuggest } from './slash-suggest';
import { registerSkillWidget } from './skill-widget';
import { registerSplashBanner } from './splash-banner';
import { registerTierListWidget } from './tier-list-widget';
import { registerWidgetRibbon } from './widget-ribbon';

export default class LeagueOfLegendsPlugin extends Plugin {
	onload() {
		registerLeagueMenuIcon(this);
		registerWidgetRibbon(this);
		registerEditorMenu(this);
		registerEmojiPreview(this);
		registerRankImagePreview(this);
		registerRunePageEditing(this);
		registerRuneWidget(this);
		registerBuildWidgetEditing(this);
		registerSkillWidget(this);
		registerSplashBanner(this);
		registerTierListWidget(this);
		this.registerEditorSuggest(new LolSlashSuggest(this.app));
	}
}
