export interface BuildAsset {
	name: string;
	url: string;
}

export const buildSections = {
	runes: 'Runas',
	spells: 'Hechizos de invocador',
	starting: 'Objetos iniciales',
	components: 'Componentes tempranos',
	boots: 'Botas',
	core: 'Objetos principales',
	situational: 'Objetos situacionales',
	skills: 'Orden de habilidades',
} as const;

export type BuildSection = keyof typeof buildSections;
export const sectionKeys = Object.keys(buildSections) as BuildSection[];
export const MAX_BUILD_VARIANTS = 4;

export interface BuildVariant {
	name: string;
	notes: string;
	assets: BuildAsset[];
	runePage?: string;
	skills?: string[];
}

export interface BuildWidgetData {
	id?: string;
	title: string;
	champion: BuildAsset;
	splashUrl: string;
	splashPosition?: number;
	lane: string;
	sections: Partial<Record<BuildSection, BuildVariant[]>>;
}

export function decodeBuildWidgetData(encoded: string): BuildWidgetData {
	const value: unknown = JSON.parse(decodeURIComponent(encoded));
	if (!isRecord(value) || typeof value.title !== 'string' || !isAsset(value.champion) ||
		typeof value.splashUrl !== 'string' || typeof value.lane !== 'string') {
		throw new Error('Configuración de build no válida.');
	}

	const sections: BuildWidgetData['sections'] = {};
	if (isRecord(value.sections)) {
		for (const key of sectionKeys) {
			const variants = value.sections[key];
			if (Array.isArray(variants)) {
				sections[key] = variants.filter(isVariant);
			}
		}
	} else {
		// Widgets guardados antes de introducir las variantes.
		for (const [key, assets] of [
			['runes', value.runes], ['spells', value.spells], ['core', value.items],
		] as const) {
			if (Array.isArray(assets) && assets.length) {
				sections[key] = [{ name: '', notes: '', assets: assets.filter(isAsset) }];
			}
		}
		if (isSkills(value.skillOrder) && value.skillOrder.length) {
			sections.skills = [{ name: '', notes: '', assets: [], skills: value.skillOrder }];
		}
	}

	return {
		id: typeof value.id === 'string' ? value.id : undefined,
		splashPosition: typeof value.splashPosition === 'number' && value.splashPosition >= 0 && value.splashPosition <= 100
			? value.splashPosition : undefined,
		title: value.title, champion: value.champion, splashUrl: value.splashUrl, lane: value.lane, sections,
	};
}

function isVariant(value: unknown): value is BuildVariant {
	return isRecord(value) && typeof value.name === 'string' && typeof value.notes === 'string' &&
		Array.isArray(value.assets) && value.assets.every(isAsset) &&
		(value.runePage === undefined || typeof value.runePage === 'string') &&
		(value.skills === undefined || isSkills(value.skills));
}

function isSkills(value: unknown): value is string[] {
	return Array.isArray(value) && value.every((skill) => typeof skill === 'string' && (skill === '' || /^[QWER]$/.test(skill)));
}

function isAsset(value: unknown): value is BuildAsset {
	return isRecord(value) && typeof value.name === 'string' && typeof value.url === 'string';
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null;
}

export function safeImageUrl(value: string): string {
	try {
		const url = new URL(value);
		return url.protocol === 'https:' && url.hostname === 'ddragon.leagueoflegends.com' ? url.href : '';
	} catch {
		return '';
	}
}
