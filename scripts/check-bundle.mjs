// İlk yük bütçesi: ilk çizim için indirilen JS'in gzip toplamı ≤ 162 KB.
// Sayılan: index.html'in yüklediği giriş dosyaları + bütün sayfa/düzen düğümleri (nodes/*) ve statik içe aktarma zincirleri.
// Kullanım: npm run build && node scripts/check-bundle.mjs
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';
import { gzipSync } from 'node:zlib';

// Kullanıcı kararı (2026-12-11): İngilizce desteği ve tanıtım turuyla sınır 150'den 160'a çıktı.
// Kullanıcı kararı (2026-12-12): özel vurgu rengiyle 162'ye çıktı.
const LIMIT_KB = 162;
// Kullanıcı kararı (2026-12-07): sınırın 0,5 KB üstüne kadar tolerans.
const TOLERANCE_KB = 0.5;
const root = resolve('build');
const html = readFileSync(join(root, 'index.html'), 'utf8');

const toFile = (url) => join(root, url.replace(/^\.?\//, ''));
const start = new Set();
for (const tag of html.match(/<link\b[^>]*>/g) ?? []) {
	if (!/rel="modulepreload"/.test(tag)) continue;
	const href = tag.match(/href="([^"]+)"/)?.[1];
	if (href) start.add(toFile(href));
}
for (const m of html.matchAll(/<script\b[^>]*src="([^"]+)"/g)) start.add(toFile(m[1]));
for (const m of html.matchAll(/import\(\s*["']([^"']+\.js)["']\s*\)/g)) start.add(toFile(m[1]));
const nodesDir = join(root, '_app/immutable/nodes');
const nodes = existsSync(nodesDir) ? readdirSync(nodesDir).filter((f) => f.endsWith('.js')) : [];
const rootNode = nodes.find((f) => /^0\.[\w-]+\.js$/.test(f));
// Hangi sayfa düğümünün ilk açılışta yükleneceği adrese göre değişir; hepsini saymak en kötü durumu ölçer.
for (const n of nodes) start.add(join(nodesDir, n));

// Statik içe aktarmaları izle (dinamik import() tembel yüklemedir, sayılmaz).
const seen = new Set();
const queue = [...start];
while (queue.length) {
	const file = queue.pop();
	if (seen.has(file)) continue;
	if (!existsSync(file)) {
		console.error(`Bulunamadı: ${relative(root, file)}`);
		process.exit(1);
	}
	seen.add(file);
	const src = readFileSync(file, 'utf8');
	for (const m of src.matchAll(/(?:\bfrom\s*|\bimport\s*)["'](\.{1,2}\/[^"']+\.js)["']/g)) {
		queue.push(resolve(dirname(file), m[1]));
	}
}

let total = 0;
const rows = [];
for (const f of seen) {
	const size = gzipSync(readFileSync(f), { level: 9 }).length;
	total += size;
	rows.push([relative(root, f), size]);
}
rows.sort((a, b) => b[1] - a[1]);
for (const [u, s] of rows.slice(0, 8)) console.log(`  ${(s / 1024).toFixed(1).padStart(6)} KB  ${u}`);
const kb = total / 1024;
console.log(
	`İlk yük JS: ${kb.toFixed(2)} KB gzip (sınır ${LIMIT_KB} + ${TOLERANCE_KB} tolerans) · ${seen.size} dosya`
);
if (seen.size === 0 || !rootNode || kb > LIMIT_KB + TOLERANCE_KB) {
	console.error(!rootNode ? 'Kök düzen düğümü (nodes/0) bulunamadı.' : 'Bütçe aşıldı.');
	process.exit(1);
}
