// @vitest-environment happy-dom
import { beforeEach, expect, test } from 'vitest';
import { clearSettingsDirty, markSettingsDirty, settingsDirty } from '#lib/design/apply-theme.ts';

beforeEach(() => localStorage.clear());

test('hesaba yazılmamış ayar işareti sayfa yenilense de kalır, yazılınca kalkar', () => {
	expect(settingsDirty()).toBe(false);
	markSettingsDirty();
	expect(settingsDirty()).toBe(true);
	expect(localStorage.length).toBeGreaterThan(0);
	clearSettingsDirty();
	expect(settingsDirty()).toBe(false);
});
