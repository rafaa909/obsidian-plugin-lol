import type { BuildAsset, BuildSection } from './build-widget-data';
import { DATA_DRAGON_CDN } from './data-dragon';
import { loadItems, type GameItem } from './item-picker';
import { loadSummonerSpells } from './summoner-picker';

const STARTING_GOLD = 500;
const BASIC_BOOTS_ID = '1001';

export async function loadBuildAssets(section: BuildSection): Promise<BuildAsset[]> {
	if (section === 'spells') {
		return (await loadSummonerSpells()).map(({ name, image }) => ({ name, url: `${DATA_DRAGON_CDN}/img/spell/${image}` }));
	}
	const items = (await loadItems('es_ES')).filter((item) => matchesSection(item, section));
	if (section === 'boots') {
		items.sort((first, second) => Number(second.id === BASIC_BOOTS_ID) - Number(first.id === BASIC_BOOTS_ID));
	}
	return items.map(({ name, iconUrl }) => ({ name, url: iconUrl }));
}

function matchesSection(item: GameItem, section: BuildSection): boolean {
	const boots = item.id === BASIC_BOOTS_ID || item.tags.includes('Boots');
	const consumable = item.tags.includes('Consumable') || item.tags.includes('Trinket');
	switch (section) {
		case 'boots':
			return boots;
		case 'starting':
			return !boots && !item.hasRecipe && item.cost !== undefined && item.cost <= STARTING_GOLD;
		case 'components':
			return !boots && !consumable && item.buildsIntoItem;
		case 'core':
		case 'situational':
			return !boots && !consumable && !item.buildsIntoItem &&
				(item.hasRecipe || (item.cost !== undefined && item.cost > STARTING_GOLD));
		default:
			return false;
	}
}

export function getBuildAssetAliases(asset: BuildAsset): readonly string[] {
	return asset.url.endsWith('/img/item/' + BASIC_BOOTS_ID + '.png')
		? ['Botas básicas', 'Botas basicas', 'Botas normales', 'Botas de tela', 'Botas normales de tela']
		: [];
}

export function hasBuildAsset(assets: readonly BuildAsset[], candidate: BuildAsset): boolean {
	const itemPath = /\/img\/item\/\d+\.png$/;
	const item = candidate.url.match(itemPath)?.[0];
	return assets.some(({ url }) => url === candidate.url || (item !== undefined && url.endsWith(item)));
}
