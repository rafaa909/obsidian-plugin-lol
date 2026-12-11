export function renderWidgetTitle(parent: HTMLElement, title: string, onChange?: (title: string) => void): HTMLInputElement | undefined {
	parent.empty();
	if (!onChange) {
		if (title.trim()) {
			parent.createEl('h4', { text: title });
		}
		return;
	}

	const input = parent.createEl('input', {
		cls: 'lol-widget-title-input',
		attr: { type: 'text', 'aria-label': 'Título', placeholder: 'Título opcional' },
	});
	input.value = title;
	input.oninput = () => onChange(input.value);
	return input;
}
