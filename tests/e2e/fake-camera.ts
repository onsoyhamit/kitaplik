// Chromium'un sahte kamerası için EAN-13 barkodları çizen Y4M video üretir (yalnız testlerde).
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const L = [
	'0001101',
	'0011001',
	'0010011',
	'0111101',
	'0100011',
	'0110001',
	'0101111',
	'0111011',
	'0110111',
	'0001011'
];
const R = L.map((c) => [...c].map((b) => (b === '0' ? '1' : '0')).join(''));
const G = R.map((c) => [...c].reverse().join(''));
const PARITY = [
	'LLLLLL',
	'LLGLGG',
	'LLGGLG',
	'LLGGGL',
	'LGLLGG',
	'LGGLLG',
	'LGGGLL',
	'LGLGLG',
	'LGLGGL',
	'LGGLGL'
];

/** 13 haneli kodun 95 modülü (true = siyah çubuk). */
export function ean13Modules(code: string): boolean[] {
	if (!/^\d{13}$/.test(code)) throw new Error(`EAN-13 değil: ${code}`);
	const d = [...code].map(Number);
	let bits = '101';
	for (let i = 1; i <= 6; i++) bits += (PARITY[d[0]][i - 1] === 'L' ? L : G)[d[i]];
	bits += '01010';
	for (let i = 7; i <= 12; i++) bits += R[d[i]];
	bits += '101';
	return [...bits].map((b) => b === '1');
}

const W = 320;
const H = 240;
const MODULE = 2;

function frame(code: string | null): Buffer {
	const y = Buffer.alloc(W * H, 235);
	if (code) {
		const mods = ean13Modules(code);
		const x0 = Math.floor((W - mods.length * MODULE) / 2);
		for (let row = 50; row < 190; row++)
			mods.forEach((black, m) => {
				if (black) y.fill(16, row * W + x0 + m * MODULE, row * W + x0 + (m + 1) * MODULE);
			});
	}
	const uv = Buffer.alloc((W / 2) * (H / 2) * 2, 128);
	return Buffer.concat([Buffer.from('FRAME\n'), y, uv]);
}

/**
 * Kodları sırayla gösteren video yazar (null: boş kare). Video döngüde oynar.
 * Dosya yolunu döner; Chromium'a --use-file-for-fake-video-capture ile verilir.
 */
export function writeFakeCamera(name: string, codes: (string | null)[], framesEach = 8, fps = 4): string {
	// test-results koşu başında silindiği için geçici klasöre yazılır.
	const dir = join(tmpdir(), 'kitapligim-fake-camera');
	mkdirSync(dir, { recursive: true });
	const path = join(dir, `${name}.y4m`);
	const head = Buffer.from(`YUV4MPEG2 W${W} H${H} F${fps}:1 Ip A1:1 C420jpeg\n`);
	const frames = codes.flatMap((c) => Array.from({ length: framesEach }, () => frame(c)));
	writeFileSync(path, Buffer.concat([head, ...frames]));
	return path;
}

/** Sahte kamerayla Chromium başlatma seçenekleri. */
export function cameraLaunch(path: string) {
	return {
		args: [
			'--use-fake-ui-for-media-stream',
			'--use-fake-device-for-media-stream',
			`--use-file-for-fake-video-capture=${path}`
		]
	};
}
