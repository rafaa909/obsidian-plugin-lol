import { RUNE_IMAGE_CDN, type RuneStyle } from './rune-data';
import type { RuneGridEditor } from './rune-grid-modal';
import { renderRuneLayout } from './rune-page-view';

export function renderRuneWidgetGrid(
	preview: HTMLElement,
	markup: string,
	styles: readonly RuneStyle[],
	ids?: readonly [number, number],
	grid?: RuneGridEditor,
): void {
	preview.empty();
	const select = grid ? (column: number, row: number, index: number) => grid.chooseRune(column, row, index) : undefined;
	renderRuneLayout(preview, markup, select, (column, index) => {
		renderBranchSelector(preview, column, index, styles, ids, grid);
	});
}

function renderBranchSelector(preview: HTMLElement, column: HTMLElement, index: number, styles: readonly RuneStyle[], ids?: readonly [number, number], grid?: RuneGridEditor): void {
	const branch = index === 0 ? 'primary' : 'secondary';
	const name = branch === 'primary' ? 'Rama principal' : 'Rama secundaria';
	const selector = column.createDiv({ cls: 'lol-rune-branch-selector' });
	selector.createSpan({ text: name });
	const icons = selector.createDiv({ cls: 'lol-rune-branch-icons', attr: { role: 'group', 'aria-label': name } });
	for (const style of styles) {
		const key = branch + '-' + style.id;
		const button = icons.createEl('button', {
			cls: 'lol-rune-branch-icon',
			attr: { type: 'button', title: style.name, 'aria-label': style.name,
				'aria-pressed': String(style.id === ids?.[index]), 'data-rune-branch': key },
		});
		button.disabled = !grid || (branch === 'secondary' && style.id === ids?.[0]);
		button.createEl('img', { attr: { src: RUNE_IMAGE_CDN + '/' + style.icon, alt: '', draggable: 'false' } });
		if (grid) {
			button.onclick = () => {
				const focused = button.ownerDocument.activeElement === button;
				grid.chooseBranch(branch, style);
				if (focused) {
					preview.querySelector<HTMLElement>('[data-rune-branch="' + key + '"]')?.focus({ preventScroll: true });
				}
			};
		}
	}
}
