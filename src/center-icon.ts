import { EditorView } from '@codemirror/view';
import type { Editor, EditorPosition } from 'obsidian';
import { safeImageUrl } from './build-widget-data';
import type { LeagueMenuAction } from './league-menu';
import { isRankOrPositionIcon } from './rank-position-icons';

const markdownImage = /!\[([^\]\r\n]*)\]\((https:\/\/[^\s)]+)\)/g;
export const iconImageTag = /<img src="([^"\r\n]+)" class="(lol-inline-emoji|lol-champion-emoji|lol-centered-icon(?: lol-(?:inline|champion)-emoji)?)" alt="([^"\r\n]*)"(?: width="(\d+)")?\s*\/?>/g;

export function getClickedIcon(event: MouseEvent): number | undefined {
	const target = event.target;
	if (!(target instanceof Element)) return undefined;
	const image = target.closest('img');
	const editor = image?.closest<HTMLElement>('.cm-editor');
	return image && editor ? EditorView.findFromDOM(editor)?.posAtDOM(image) : undefined;
}

export function centerIconAction(editor: Editor, clickedOffset?: number): LeagueMenuAction | undefined {
	const clicked = clickedOffset === undefined ? undefined : editor.offsetToPos(clickedOffset);
	const from = clicked ?? editor.getCursor('from');
	const to = clicked ?? editor.getCursor('to');
	if (from.line !== to.line) return;
	const line = editor.getLine(from.line);
	const icons = [
		...Array.from(line.matchAll(markdownImage), (match) => {
			const [markup, alt = '', url = ''] = match;
			const size = /\|(\d+)$/.exec(alt);
			const label = size ? alt.slice(0, size.index) : alt;
			const width = size ? ` width="${size[1]}"` : '';
			return {
				markup, url, start: match.index, centered: false,
				replacement: `<img src="${escapeAttribute(url)}" class="lol-centered-icon" alt="${escapeAttribute(label)}"${width}>`,
			};
		}),
		...Array.from(line.matchAll(iconImageTag), (match) => {
			const [markup, url = '', className = '', alt = '', width] = match;
			const centered = className.startsWith('lol-centered-icon');
			let replacement = markup.replace('class="', 'class="lol-centered-icon ');
			if (className === 'lol-centered-icon') {
				const size = width ? `|${width}` : '';
				replacement = `![${decodeIconLabel(alt)}${size}](${decodeIconLabel(url)})`;
			} else if (centered) {
				replacement = markup.replace('class="lol-centered-icon ', 'class="');
			}
			return { markup, url, start: match.index, centered, replacement };
		}),
	];
	const inlineCode = [...line.matchAll(/(`+)(?!`)(.+?)\1(?!`)/g)];
	const choices = icons.filter(({ start, markup, url }) => {
		const end = start + markup.length;
		return (isRankOrPositionIcon(url) || safeImageUrl(url))
			&& !inlineCode.some((span) => start >= span.index && start < span.index + span[0].length)
			&& (from.ch === to.ch || (from.ch <= start && to.ch >= end));
	});
	const icon = choices.find(({ start, markup }) => from.ch >= start && from.ch <= start + markup.length)
		?? (choices.length === 1 ? choices[0] : undefined);
	if (!icon || isInFence(editor, from)) return;

	return {
		title: icon.centered ? 'Quitar centrado' : 'Centrar icono',
		icon: 'align-center',
		run: () => {
			if (editor.getLine(from.line) !== line) return;
			if (icon.centered) {
				editor.replaceRange(icon.replacement, { line: from.line, ch: icon.start },
					{ line: from.line, ch: icon.start + icon.markup.length });
				return;
			}
			const before = line.slice(0, icon.start).trimEnd();
			const after = line.slice(icon.start + icon.markup.length).trimStart();
			const previous = from.line > 0 ? editor.getLine(from.line - 1) : '';
			const next = from.line + 1 < editor.lineCount() ? editor.getLine(from.line + 1) : '';
			const prefix = before.trim() ? `${before}\n\n` : previous.trim() ? '\n' : '';
			const suffix = after.trim() ? `\n\n${after}` : next.trim() ? '\n' : '';
			editor.replaceRange(prefix + icon.replacement + suffix, { line: from.line, ch: 0 }, { line: from.line, ch: line.length });
		},
	};
}

function isInFence(editor: Editor, position: EditorPosition): boolean {
	let fence = '';
	for (let line = 0; line < position.line; line++) {
		const match = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(editor.getLine(line));
		const marker = match?.[1];
		if (!marker) continue;
		if (!fence) {
			fence = marker;
		} else if (marker[0] === fence[0] && marker.length >= fence.length && !match?.[2]?.trim()) {
			fence = '';
		}
	}
	return Boolean(fence);
}

function escapeAttribute(value: string): string {
	return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function decodeIconLabel(value: string): string {
	return value.replace(/&quot;/g, '"').replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}
