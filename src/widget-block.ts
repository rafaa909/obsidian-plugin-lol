import type { MarkdownView } from 'obsidian';

export async function replaceWidgetBlock(
	view: MarkdownView,
	previous: string,
	next: string,
	lineStart?: number,
	keepEditorSelection = false,
): Promise<void> {
	if (view.getMode() === 'source') {
		const editor = view.editor;
		const start = locateBlock(editor.getValue(), previous, lineStart);
		if (previous === next) {
			return;
		}
		if (keepEditorSelection) {
			// Leave the fence and the cursor in place when only a widget's data changes.
			let prefix = 0;
			while (prefix < previous.length && prefix < next.length && previous[prefix] === next[prefix]) {
				prefix++;
			}
			let oldEnd = previous.length;
			let newEnd = next.length;
			while (oldEnd > prefix && newEnd > prefix && previous[oldEnd - 1] === next[newEnd - 1]) {
				oldEnd--;
				newEnd--;
			}
			editor.transaction({
				changes: [{ from: editor.offsetToPos(start + prefix), to: editor.offsetToPos(start + oldEnd), text: next.slice(prefix, newEnd) }],
			});
		} else {
			editor.replaceRange(next, editor.offsetToPos(start), editor.offsetToPos(start + previous.length));
		}
		return;
	}
	if (!view.file) {
		throw new Error('No hay una nota abierta.');
	}
	await view.app.vault.process(view.file, (source) => {
		const crlf = source.includes('\r\n') && !source.includes(previous);
		const original = crlf ? previous.replace(/\n/g, '\r\n') : previous;
		const replacement = crlf ? next.replace(/\n/g, '\r\n') : next;
		const start = locateBlock(source, original, lineStart);
		return source.slice(0, start) + replacement + source.slice(start + original.length);
	});
}

function locateBlock(source: string, markup: string, lineStart?: number): number {
	const first = source.indexOf(markup);
	if (first >= 0 && source.indexOf(markup, first + markup.length) < 0) {
		return first;
	}
	if (lineStart !== undefined) {
		const position = source.split('\n').slice(0, lineStart).join('\n').length + (lineStart ? 1 : 0);
		if (source.startsWith(markup, position)) {
			return position;
		}
	}
	throw new Error('No se pudo identificar el bloque del widget.');
}

export function preserveScroll(widget: HTMLElement): (isSameNote?: () => boolean) => void {
	const scroller = widget.closest<HTMLElement>('.cm-scroller, .markdown-preview-view');
	const window = widget.ownerDocument.defaultView;
	if (!scroller || !window) {
		return () => {};
	}
	const { scrollTop, scrollLeft } = scroller;
	return (isSameNote = () => true) => {
		const restore = () => {
			if (scroller.isConnected && isSameNote()) {
				scroller.scrollTo({ top: scrollTop, left: scrollLeft, behavior: 'instant' });
			}
		};
		restore();
		// Live Preview can measure the replacement block on the next frame.
		window.requestAnimationFrame(() => { window.requestAnimationFrame(restore); });
	};
}
