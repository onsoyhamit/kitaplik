// İlk çizimden önce kayıtlı tema, vurgu rengi ve yazı boyutunu uygular (açık tema yanıp sönmesin).
// src/lib/design/apply-theme.ts ile aynı anahtar ve kurallar.
(function () {
	var s = { theme: 'system', fontScale: 1 };
	try {
		var v = JSON.parse(localStorage.getItem('kitapligim.settings') || 'null');
		if (v && ['system', 'light', 'dark'].indexOf(v.theme) >= 0 && [0.9, 1, 1.15, 1.3].indexOf(v.fontScale) >= 0) s = v;
	} catch {
		/* bozuk kayıt: varsayılan */
	}
	var dark = s.theme === 'dark' || (s.theme === 'system' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
	var html = document.documentElement;
	html.setAttribute('data-theme', dark ? 'dark' : 'light');
	var presets = ['teal', 'amber', 'forest', 'brick', 'navy', 'plum'];
	var custom = s.accentVars && s.accentVars[dark ? 'dark' : 'light'];
	if (custom && /^#[0-9a-f]{6}$/.test(s.accent)) {
		html.setAttribute('data-accent', 'custom');
		html.style.setProperty('--accent', custom.accent);
		html.style.setProperty('--on-accent', custom.onAccent);
	} else html.setAttribute('data-accent', presets.indexOf(s.accent) >= 0 ? s.accent : 'teal');
	html.style.fontSize = 16 * s.fontScale + 'px';
	var meta = document.querySelector('meta[name=theme-color]');
	if (meta) meta.setAttribute('content', dark ? '#0F1A2B' : '#F7F3EC');
})();
