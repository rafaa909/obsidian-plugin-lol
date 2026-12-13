import { App, SuggestModal } from 'obsidian';
import { cropRankImage } from './rank-image-preview';

interface NamedSuggestion {
	name: string;
}

export class NameSuggestModal<T extends NamedSuggestion> extends SuggestModal<T> {
	constructor(
		app: App,
		private readonly suggestions: T[],
		placeholder: string,
		private readonly onChoose: (suggestion: T) => void,
		private readonly getIcon?: (suggestion: T) => string,
		private readonly getAliases?: (suggestion: T) => readonly string[],
	) {
		super(app);
		this.setPlaceholder(placeholder);
	}

	getSuggestions(query: string): T[] {
		const normalizedQuery = query.trim().toLocaleLowerCase();
		return this.suggestions.filter((suggestion) =>
			suggestion.name.toLocaleLowerCase().includes(normalizedQuery) ||
			this.getAliases?.(suggestion).some((alias) => alias.toLocaleLowerCase().includes(normalizedQuery)),
		);
	}

	renderSuggestion(suggestion: T, element: HTMLElement): void {
		const src = this.getIcon?.(suggestion);
		if (src) {
			const row = element.createDiv({ cls: 'lol-asset-suggestion' });
			const image = row.createEl('img', { attr: { src, alt: '', loading: 'lazy' } });
			cropRankImage(image, src);
			row.createSpan({ text: suggestion.name });
			return;
		}
		element.setText(suggestion.name);
	}

	onChooseSuggestion(suggestion: T, _event: MouseEvent | KeyboardEvent): void {
		this.onChoose(suggestion);
	}
}
