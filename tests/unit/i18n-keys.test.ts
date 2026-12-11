// Kaynaktaki her t('…') metninin İngilizcesi olmalı; yer tutucular aynı olmalı.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { EN } from '../../src/lib/i18n/en.ts';

const files = (dir: string): string[] =>
	readdirSync(dir).flatMap((f) => {
		const p = join(dir, f);
		return statSync(p).isDirectory() ? files(p) : /\.(svelte|ts)$/.test(f) ? [p] : [];
	});

const keys = new Set<string>();
for (const f of files('src').filter((f) => !f.includes('i18n')))
	// Prettier kesme işaretli metinleri çift tırnağa çevirir: iki yazım da taranır.
	for (const m of readFileSync(f, 'utf8').matchAll(/\bt\(\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")/g))
		keys.add((m[1] ?? m[2]).replace(/\\(.)/g, (_, c: string) => (c === 'n' ? '\n' : c)));
const holes = (s: string) => [...new Set(s.match(/\{\w+\}/g))].sort().join();

test('her metnin İngilizcesi var, fazlalık yok', () => {
	expect([...keys].filter((k) => !(k in EN))).toEqual([]);
	expect(Object.keys(EN).filter((k) => !keys.has(k))).toEqual([]);
});

test('yer tutucular iki dilde aynı', () => {
	expect(Object.entries(EN).filter(([tr, en]) => en.split('|').some((v) => holes(v) !== holes(tr)))).toEqual(
		[]
	);
});
