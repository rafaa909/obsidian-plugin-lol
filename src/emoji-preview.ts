import { Prec, type Range, type Text } from '@codemirror/state';
import { Decoration, EditorView, ViewPlugin, WidgetType, type DecorationSet, type ViewUpdate } from '@codemirror/view';
import { editorLivePreviewField, type Plugin } from 'obsidian';
import { safeImageUrl } from './build-widget-data';
import { decodeIconLabel, iconImageTag } from './center-icon';
import { isRankOrPositionIcon } from './rank-position-icons';
import { cropRankImage, isRankImage } from './rank-image-preview';

const rankMarkdown = /!\[([^\]\r\n]*)\]\((https:\/\/raw\.communitydragon\.org\/[^\s)]+)\)/g;
const fenceLine = /^ {0,3}(`{3,}|~{3,})(.*)$/;
const fencedByDocument = new WeakMap<Text, Array<{ from: number; to: number }>>();

class EmojiIcon extends WidgetType {
	constructor(
		private readonly src: string,
		private readonly className: string,
		private readonly label: string,
		private readonly width?: string,
	) {
		super();
	}

	eq(other: EmojiIcon): boolean {
		return other.src === this.src && other.className === this.className && other.label === this.label
			&& other.width === this.width;
	}

	toDOM(view: EditorView): HTMLElement {
		const image = view.dom.ownerDocument.createElement('img');
		image.className = this.className;
		image.src = this.src;
		image.alt = this.label;
		image.title = this.label;
		image.draggable = false;
		if (this.width) image.setAttribute('width', this.width);
		cropRankImage(image, this.src);
		if (this.className === 'lol-rank-image') {
			const embed = view.dom.ownerDocument.createElement('span');
			embed.className = 'external-embed image-embed is-loaded';
			embed.setAttribute('src', this.src);
			embed.setAttribute('alt', this.label);
			embed.append(image);
			return embed;
		}
		return image;
	}
}

function isLivePreview(view: EditorView): boolean {
	return view.state.field(editorLivePreviewField, false) === true;
}

function fences(doc: Text): Array<{ from: number; to: number }> {
	const cached = fencedByDocument.get(doc);
	if (cached) {
		return cached;
	}
	const ranges: Array<{ from: number; to: number }> = [];
	let open: { from: number; marker: string } | undefined;
	let offset = 0;
	const lines = doc.iterLines();
	for (let line = lines.next(); !line.done; line = lines.next()) {
		const match = fenceLine.exec(line.value);
		const marker = match?.[1];
		if (marker && !open) {
			open = { from: offset, marker };
		} else if (marker && open && marker[0] === open.marker[0] && marker.length >= open.marker.length && !match?.[2]?.trim()) {
			ranges.push({ from: open.from, to: offset + line.value.length });
			open = undefined;
		}
		offset += line.value.length + 1;
	}
	if (open) {
		ranges.push({ from: open.from, to: doc.length });
	}
	fencedByDocument.set(doc, ranges);
	return ranges;
}

function renderEmojis(view: EditorView): DecorationSet {
	if (!isLivePreview(view)) {
		return Decoration.none;
	}
	const doc = view.state.doc;
	const decorations: Range<Decoration>[] = [];
	let lastLine = 0;
	for (const { from, to } of view.visibleRanges) {
		const end = doc.lineAt(to).number;
		for (let number = Math.max(lastLine + 1, doc.lineAt(from).number); number <= end; number++) {
			lastLine = number;
			const line = doc.line(number);
			const matches = [
				...line.text.matchAll(iconImageTag),
				...Array.from(line.text.matchAll(rankMarkdown), (match) => ({
					markup: match[0], src: match[2] ?? '', className: 'lol-rank-image', label: match[1] ?? '', index: match.index ?? 0,
				})).filter(({ src }) => isRankImage(src)),
			];
			if (!matches.length || fences(doc).some((range) => line.from >= range.from && line.from <= range.to)) {
				continue;
			}
			const inlineCode = [...line.text.matchAll(/(`+)(?!`)(.+?)\1(?!`)/g)];
			for (const match of matches) {
				const [markup, rawSrc, className, rawLabel, width] = 'markup' in match
					? [match.markup, match.src, match.className, match.label]
					: match;
				const index = match.index ?? 0;
				const src = rawSrc && isRankOrPositionIcon(rawSrc) ? rawSrc : safeImageUrl(rawSrc ?? '');
				if (!src || !className || inlineCode.some((span) => index >= (span.index ?? 0) && index < (span.index ?? 0) + span[0].length)) {
					continue;
				}
				const label = decodeIconLabel(rawLabel ?? '');
				const icon = Decoration.replace({ widget: new EmojiIcon(src, className, label, width) });
				decorations.push(icon.range(line.from + index, line.from + index + (markup?.length ?? 0)));
			}
		}
	}
	return Decoration.set(decorations, true);
}

const emojiPreview = ViewPlugin.fromClass(class {
	decorations: DecorationSet;

	constructor(view: EditorView) {
		this.decorations = renderEmojis(view);
	}

	update(update: ViewUpdate): void {
		if (update.docChanged || update.viewportChanged ||
			update.startState.field(editorLivePreviewField, false) !== update.state.field(editorLivePreviewField, false)) {
			this.decorations = renderEmojis(update.view);
		}
	}
}, {
	decorations: (plugin) => plugin.decorations,
	provide: (extension) => EditorView.atomicRanges.of((view) => view.plugin(extension)?.decorations ?? Decoration.none),
});

export function registerEmojiPreview(plugin: Plugin): void {
	plugin.registerEditorExtension(Prec.high(emojiPreview));
}
