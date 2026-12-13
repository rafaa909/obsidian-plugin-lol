import { requestUrl, type Plugin } from 'obsidian';
import { rankIcons } from './rank-position-icons';

const cropped = new Map<string, Promise<string>>();

export function isRankImage(url: string): boolean {
	return rankIcons.some((icon) => icon.url === url);
}

export function cropRankImage(image: HTMLImageElement, url: string): void {
	if (!isRankImage(url)) {
		return;
	}
	image.addClass('lol-rank-image');
	void getCroppedRankImage(url, image.ownerDocument).then((src) => {
		if (image.getAttribute('src') === url) {
			image.src = src;
		}
	}).catch(() => undefined);
}

function getCroppedRankImage(url: string, document: Document): Promise<string> {
	let imagePromise = cropped.get(url);
	if (!imagePromise) {
		imagePromise = trimImage(url, document).catch((error: unknown) => {
			cropped.delete(url);
			throw error;
		});
		cropped.set(url, imagePromise);
	}
	return imagePromise;
}

async function trimImage(url: string, document: Document): Promise<string> {
	const response = await requestUrl({ url });
	const original = URL.createObjectURL(new Blob([response.arrayBuffer], { type: 'image/png' }));
	try {
		const image = document.createElement('img');
		image.src = original;
		await image.decode();
		const canvas = document.createElement('canvas');
		const { naturalWidth: width, naturalHeight: height } = image;
		canvas.width = width;
		canvas.height = height;
		const context = canvas.getContext('2d');
		if (!context) {
			return url;
		}
		context.drawImage(image, 0, 0);
		const { data } = context.getImageData(0, 0, width, height);
		let left = width, top = height, right = -1, bottom = -1;
		for (let y = 0; y < height; y++) {
			for (let x = 0; x < width; x++) {
				if ((data[(y * width + x) * 4 + 3] ?? 0) > 8) {
					left = Math.min(left, x);
					top = Math.min(top, y);
					right = Math.max(right, x);
					bottom = y;
				}
			}
		}
		if (right < left || bottom < top) {
			return url;
		}
		const croppedWidth = right - left + 1;
		const croppedHeight = bottom - top + 1;
		canvas.width = croppedWidth;
		canvas.height = croppedHeight;
		context.drawImage(image, left, top, croppedWidth, croppedHeight, 0, 0, croppedWidth, croppedHeight);
		return canvas.toDataURL('image/png');
	} finally {
		URL.revokeObjectURL(original);
	}
}

export function registerRankImagePreview(plugin: Plugin): void {
	plugin.registerMarkdownPostProcessor((root) => {
		const images = root.instanceOf(HTMLImageElement) ? [root] : root.querySelectorAll('img');
		for (const image of Array.from(images)) {
			cropRankImage(image, image.getAttribute('src') ?? '');
		}
	});
}
