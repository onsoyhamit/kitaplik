// static/splash.js'i scripts/splash.src.js'ten küçülterek üretir (ilk yük JS bütçesi için).
import { readFileSync, writeFileSync } from 'node:fs';
import { minify } from 'rolldown/experimental';

const src = readFileSync('scripts/splash.src.js', 'utf8');
const { code } = await minify('splash.js', src, {});
writeFileSync('static/splash.js', code);
console.log(`static/splash.js: ${code.length} bayt`);
