const rankPath = 'https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-static-assets/global/default/ranked-emblem';
const positionPath = 'https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-parties/global/default';
export const rankIcons = ([
	['Hierro', 'iron'], ['Bronce', 'bronze'], ['Plata', 'silver'], ['Oro', 'gold'],
	['Platino', 'platinum'], ['Esmeralda', 'emerald'], ['Diamante', 'diamond'],
	['Maestro', 'master'], ['Gran Maestro', 'grandmaster'], ['Aspirante', 'challenger'],
] as const).map(([name, id]) => ({ name, id, url: `${rankPath}/emblem-${id}.png` }));

export const positionIcons = ([
	['Top', 'top'], ['Mid', 'middle'], ['Jungla', 'jungle'], ['Bot', 'bottom'], ['Support', 'utility'],
] as const).map(([name, id]) => ({ name, id, url: `${positionPath}/icon-position-button-${id}.png` }));

export function isRankOrPositionIcon(url: string): boolean {
	return rankIcons.some((icon) => icon.url === url) || positionIcons.some((icon) => icon.url === url);
}

