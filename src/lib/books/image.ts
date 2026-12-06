// Tarayıcıda görüntü küçültme: telefonun büyük fotoğrafı WebP'ye (desteklenmiyorsa JPEG'e) çevrilir.

export class UnsupportedImageError extends Error {
	constructor() {
		super('unsupported-image');
	}
}

/** Görüntüyü çözer; tarayıcı çözemezse (HEIC vb.) UnsupportedImageError. EXIF yönü uygulanır. */
export async function decodeImage(file: Blob): Promise<ImageBitmap> {
	try {
		return await createImageBitmap(file, { imageOrientation: 'from-image' });
	} catch {
		throw new UnsupportedImageError();
	}
}

async function encode(bmp: ImageBitmap, w: number, h: number, type: string, quality: number): Promise<Blob> {
	if (typeof OffscreenCanvas !== 'undefined') {
		const c = new OffscreenCanvas(w, h);
		const g = c.getContext('2d');
		if (g) {
			g.imageSmoothingQuality = 'high';
			g.drawImage(bmp, 0, 0, w, h);
			return c.convertToBlob({ type, quality });
		}
	}
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	const g = c.getContext('2d');
	if (!g) throw new UnsupportedImageError();
	g.imageSmoothingQuality = 'high';
	g.drawImage(bmp, 0, 0, w, h);
	return new Promise((ok, fail) =>
		c.toBlob((b) => (b ? ok(b) : fail(new UnsupportedImageError())), type, quality)
	);
}

/** Uzun kenarı en çok maxPx olacak şekilde küçültür (büyütmez). Sonuç image/webp ya da image/jpeg. */
export async function resizeImage(bmp: ImageBitmap, maxPx: number, quality: number): Promise<Blob> {
	const scale = Math.min(1, maxPx / Math.max(bmp.width, bmp.height));
	const w = Math.max(1, Math.round(bmp.width * scale));
	const h = Math.max(1, Math.round(bmp.height * scale));
	const webp = await encode(bmp, w, h, 'image/webp', quality);
	if (webp.type === 'image/webp') return webp;
	// WebP kodlayamayan tarayıcı (iOS Safari) PNG döndürür: JPEG'e düş.
	return encode(bmp, w, h, 'image/jpeg', quality);
}

/** Tek görüntü için kısa yol: çöz, küçült. Çözülemezse Error('unsupported-image'). */
export async function resizeToWebp(file: Blob, maxPx: number, quality: number): Promise<Blob> {
	const bmp = await decodeImage(file);
	try {
		return await resizeImage(bmp, maxPx, quality);
	} finally {
		bmp.close();
	}
}

/** Sığmazsa kaliteyi düşürerek yeniden dener. */
export async function fitImage(
	bmp: ImageBitmap,
	spec: { px: number; q: number; max: number }
): Promise<Blob> {
	let q = spec.q;
	for (;;) {
		const b = await resizeImage(bmp, spec.px, q);
		if (b.size <= spec.max || q <= 0.4) return b;
		q -= 0.15;
	}
}
