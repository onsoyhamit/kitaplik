// Kameradan kitap barkodu okur. Tarayıcının BarcodeDetector'ı EAN-13 okuyabiliyorsa onu, yoksa
// yalnız tarama açılınca yüklenen ZXing'i kullanır (ilk yüke eklenmez).
import { isbnFromBarcode } from '#lib/catalog/isbn.ts';
import { t } from '#lib/i18n/index.ts';

export type CameraErrorKind = 'denied' | 'missing' | 'other';

export class CameraError extends Error {
	constructor(readonly kind: CameraErrorKind) {
		super(t('Kamera açılamadı ({kind}).', { kind }));
		this.name = 'CameraError';
	}
}

const INTERVAL = 150;
const REPEAT_MS = 3000;

type Detect = (video: HTMLVideoElement) => Promise<string[]>;

interface NativeDetector {
	detect(src: CanvasImageSource): Promise<{ rawValue: string }[]>;
}
interface NativeDetectorCtor {
	new (o: { formats: string[] }): NativeDetector;
	getSupportedFormats(): Promise<string[]>;
}

async function nativeDetector(): Promise<Detect | null> {
	const Ctor = (globalThis as { BarcodeDetector?: NativeDetectorCtor }).BarcodeDetector;
	if (!Ctor) return null;
	try {
		if (!(await Ctor.getSupportedFormats()).includes('ean_13')) return null;
		const d = new Ctor({ formats: ['ean_13'] });
		return async (v) => (await d.detect(v)).map((r) => r.rawValue);
	} catch {
		return null;
	}
}

async function zxingDetector(): Promise<Detect> {
	const Z = await import('@zxing/library');
	const reader = new Z.MultiFormatReader();
	const hints = new Map<import('@zxing/library').DecodeHintType, unknown>([
		[Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13]],
		[Z.DecodeHintType.TRY_HARDER, true]
	]);
	reader.setHints(hints);
	const canvas = document.createElement('canvas');
	const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
	return async (v) => {
		const w = v.videoWidth;
		const h = v.videoHeight;
		if (!w || !h) return [];
		// Büyük kareler küçültülür: çubuklar yine okunur, işlem hızlanır.
		const scale = Math.min(1, 640 / w);
		canvas.width = Math.round(w * scale);
		canvas.height = Math.round(h * scale);
		ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
		const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
		const lum = new Uint8ClampedArray(canvas.width * canvas.height);
		for (let i = 0, j = 0; j < lum.length; i += 4, j++)
			lum[j] = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
		const src = new Z.RGBLuminanceSource(lum, canvas.width, canvas.height);
		try {
			return [reader.decodeWithState(new Z.BinaryBitmap(new Z.HybridBinarizer(src))).getText()];
		} catch {
			return []; // bu karede barkod yok
		} finally {
			reader.reset();
		}
	};
}

function cameraError(e: unknown): CameraError {
	const name = (e as { name?: string })?.name;
	if (name === 'NotAllowedError' || name === 'SecurityError') return new CameraError('denied');
	if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'DevicesNotFoundError')
		return new CameraError('missing');
	return new CameraError('other');
}

/**
 * Arka kamerayı açar ve okunan her kitap barkodunu (ISBN-13) bildirir. Aynı ISBN 3 sn içinde
 * ikinci kez bildirilmez. Dönen fonksiyon taramayı durdurur ve kamerayı kapatır.
 */
export async function startScanner(
	video: HTMLVideoElement,
	onIsbn: (isbn: string) => void
): Promise<() => void> {
	if (!navigator.mediaDevices?.getUserMedia) throw new CameraError('missing');
	let stream: MediaStream;
	try {
		stream = await navigator.mediaDevices.getUserMedia({
			video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
			audio: false
		});
	} catch (e) {
		throw cameraError(e);
	}
	let stopped = false;
	let timer: ReturnType<typeof setTimeout> | undefined;
	const stop = () => {
		stopped = true;
		clearTimeout(timer);
		for (const t of stream.getTracks()) t.stop();
		video.srcObject = null;
	};
	try {
		video.srcObject = stream;
		video.muted = true;
		video.playsInline = true;
		await video.play();
		const detect = (await nativeDetector()) ?? (await zxingDetector());
		// Her ISBN için son görülme anı: kadrajda iki kitap varken de her biri bir kez bildirilir;
		// kod 3 sn görünmeyip yeniden gelirse tekrar bildirilir.
		const lastSeen = new Map<string, number>();
		const tick = async () => {
			if (stopped) return;
			try {
				for (const code of await detect(video)) {
					const isbn = isbnFromBarcode(code);
					if (!isbn) continue;
					const now = Date.now();
					const prev = lastSeen.get(isbn);
					lastSeen.set(isbn, now);
					if (prev !== undefined && now - prev < REPEAT_MS) continue;
					if (!stopped) onIsbn(isbn);
				}
			} catch (e) {
				console.warn('Barkod okunamadı.', e);
			}
			if (!stopped) timer = setTimeout(tick, INTERVAL);
		};
		void tick();
	} catch (e) {
		stop();
		throw e instanceof CameraError ? e : cameraError(e);
	}
	return stop;
}
