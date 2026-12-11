import { safeImageUrl } from './build-widget-data';

export function renderRuneLayout(
	page: HTMLElement,
	markup: string,
	onSelect?: (column: number, row: number, index: number) => void,
	renderColumnHeader?: (column: HTMLElement, index: number) => void,
): void {
	const source = parseRunePage(markup)?.querySelector('.lol-rune-page-layout');
	if (!source) {
		return;
	}
	const layout = page.createDiv({ cls: 'lol-rune-page-layout' });
	for (const [columnIndex, originalColumn] of Array.from(source.children).entries()) {
		const column = layout.createDiv({ cls: 'lol-rune-page-column' });
		renderColumnHeader?.(column, columnIndex);
		for (const [rowIndex, originalRow] of Array.from(originalColumn.children).entries()) {
			const shard = originalRow.classList.contains('lol-rune-page-row-shard');
			const row = column.createDiv({ cls: 'lol-rune-page-row' });
			if (columnIndex === 0 && rowIndex === 0) {
				row.addClass('lol-rune-keystone-row');
			}
			const icons = row.createDiv({ cls: 'lol-rune-page-icons' });
			const images = originalRow.querySelectorAll('.lol-rune-page-icon img');
			if (images.length === 4) {
				icons.addClass('lol-rune-page-icons-four');
			}
			if (shard) {
				icons.addClass('lol-rune-page-icons-shard');
			}
			for (const [index, image] of Array.from(images).entries()) {
				const src = safeImageUrl(image.getAttribute('src') ?? '');
				if (!src) {
					continue;
				}
				const name = image.getAttribute('alt') ?? '';
				const cell = columnIndex + '-' + rowIndex + '-' + index;
				const icon = onSelect ? icons.createEl('button', {
					cls: 'lol-rune-page-icon',
					attr: { type: 'button', title: name, 'aria-label': name, 'data-rune-cell': cell,
						'aria-pressed': String(image.parentElement?.classList.contains('is-selected') ?? false) },
				}) : icons.createSpan({ cls: 'lol-rune-page-icon', attr: { title: name } });
				if (onSelect) {
					icon.onclick = () => {
						const focused = icon.ownerDocument.activeElement === icon;
						onSelect(columnIndex, rowIndex, index);
						if (focused) {
							page.querySelector<HTMLElement>('[data-rune-cell="' + cell + '"]')?.focus({ preventScroll: true });
						}
					};
				}
				icon.addClass(shard ? 'lol-rune-page-icon-shard' :
					originalColumn === source.firstElementChild ? 'lol-rune-page-icon-primary' : 'lol-rune-page-icon-secondary');
				for (const cls of ['is-selected', 'lol-rune-page-icon-keystone']) {
					if (image.parentElement?.classList.contains(cls)) {
						icon.addClass(cls);
					}
				}
				icon.createEl('img', { attr: { src, alt: name } });
			}
		}
	}
}

export function parseRunePage(markup: string): Element | null {
	// Our rune renderer emits HTML void elements. Parse the snapshot as inert XML.
	const xml = markup.replace(/<img\b[^>]*>/g, (tag) => tag.slice(0, -1) + '/>');
	const document = new DOMParser().parseFromString(xml, 'application/xml');
	return document.querySelector('.lol-rune-page-output');
}
