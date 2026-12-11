// Açılış ekranı animasyonu: K logosundan küçük kitaplar düşer, her biri indiği yerde bir harfe dönüşür (1,7 sn).
// Yalnız sıfırdan açılışta (bu sekmede ilk kez), hareket kısıtlı değilse ve otomasyon tarayıcısı değilse oynar.
// Kök düzen, window.__splashEnd zamanına kadar ekranı kaldırmaz.
// Kaynak burası; static/splash.js bunun küçültülmüş halidir: `npm run splash` ile üretilir (ilk yük bütçesi için).
(function () {
	var el = document.getElementById('splash');
	if (!el) return;
	var seen;
	try {
		seen = sessionStorage.getItem('kitapligim.splash');
		sessionStorage.setItem('kitapligim.splash', 1);
	} catch {
		// depolama kapalı: her açılışta tam animasyon
	}
	var full = !seen && !matchMedia('(prefers-reduced-motion: reduce)').matches && !navigator.webdriver;
	window.__splashEnd = performance.now() + (full ? 1700 : 700);
	if (!full) return;
	el.classList.add('play');
	var letters = [...document.querySelectorAll('#sp-word span')]; // .play altında CSS ile gizli
	var COLORS = '#3F8794 #F2C46B #B5483A #6E8F6B #8A5A44'.split(' ');
	document.fonts.ready.then(function () {
		window.__splashEnd = performance.now() + 1700;
		var lg = document.getElementById('sp-logo').getBoundingClientRect();
		letters.forEach(function (s, i) {
			var r = s.getBoundingClientRect();
			var w = 10 + ((i * 7) % 5),
				h = 18 + ((i * 3) % 7);
			var x1 = r.left + r.width / 2 - w / 2;
			var y1 = r.top + r.height * 0.62 - h / 2;
			var x0 = lg.left + lg.width / 2 - w / 2;
			var y0 = lg.top + lg.height * 0.75 - h / 2;
			var b = document.createElement('div');
			b.className = 'fb';
			b.style.cssText = 'width:' + w + 'px;height:' + h + 'px;background:' + COLORS[i % 5];
			el.appendChild(b);
			var kf = [];
			for (var k = 0; k <= 26; k++) {
				var t = k / 26;
				kf.push({
					transform:
						'translate(' +
						(x0 + (x1 - x0) * t) +
						'px,' +
						(y0 + (y1 - y0) * t * t - 120 * t * (1 - t) * (1 - t)) +
						'px) rotate(' +
						(i % 2 ? 1 : -1) * (200 + i * 18) * (1 - t) * (1 - t) +
						'deg)',
					opacity: t > 0.94 ? 0 : 1
				});
			}
			var delay = 350 + i * 72;
			b.animate(kf, { duration: 410, delay: delay, fill: 'both' });
			s.animate(
				[
					{ opacity: 0, transform: 'translateY(10px) scale(.4)' },
					{ opacity: 1, transform: 'translateY(-3px) scale(1.18)', offset: 0.6 },
					{ opacity: 1, transform: 'none' }
				],
				{ duration: 380, delay: delay + 320, fill: 'both' }
			);
		});
	});
})();
