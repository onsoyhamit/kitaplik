<script lang="ts">
	// Başlıktaki logo: açılışta dik kitap yerine oturur, sarı kitap düşüp sekerek yerleşir, krem kitap kayarak gelir.
	// Çizim static/logo.svg ile aynı; hareketsiz kalması gerekirse (azaltılmış hareket) base.css animasyonları kapatır.
</script>

<svg class="logo" viewBox="0 0 100 100" width="52" height="52" aria-hidden="true">
	<rect width="100" height="100" rx="22" fill="#2F6D78" />
	<g class="spine">
		<rect x="27" y="20" width="15" height="60" rx="3" fill="#F7F3EC" />
		<path d="M27 31h15M27 69h15" stroke="#2F6D78" stroke-width="3" />
	</g>
	<g class="arm a">
		<rect
			x="46"
			y="23"
			width="13"
			height="34"
			rx="3"
			fill="#F2C46B"
			transform="rotate(42 52.5 40) translate(4 -2)"
		/>
	</g>
	<g class="arm b">
		<rect x="49" y="46" width="13" height="35" rx="3" fill="#F7F3EC" transform="rotate(-38 55.5 63.5)" />
	</g>
</svg>

<style>
	.logo {
		display: block;
		flex: none;
	}
	.logo * {
		transform-box: view-box;
	}
	.arm {
		transform-origin: 50px 50px;
	}
	.spine {
		animation: spine 0.5s ease-out both;
	}
	.a {
		animation: dropa 1.2s cubic-bezier(0.3, 0.7, 0.4, 1) 0.1s both;
	}
	.b {
		animation: dropb 1.2s cubic-bezier(0.3, 0.7, 0.4, 1) 0.45s both;
	}
	@keyframes spine {
		from {
			transform: translateY(-6px);
			opacity: 0;
		}
	}
	@keyframes dropa {
		0% {
			transform: translate(2px, -70px) rotate(-30deg);
			opacity: 0;
		}
		12% {
			opacity: 1;
		}
		52% {
			transform: translate(0, 3px) rotate(4deg);
		}
		68% {
			transform: translate(0, -7px) rotate(-2deg);
		}
		84% {
			transform: translate(0, 1px) rotate(0.5deg);
		}
		100% {
			transform: none;
		}
	}
	@keyframes dropb {
		0% {
			transform: translate(48px, -34px) rotate(38deg);
			opacity: 0;
		}
		12% {
			opacity: 1;
		}
		52% {
			transform: translate(-1px, 2px) rotate(-3deg);
		}
		70% {
			transform: translate(2px, -5px) rotate(1.5deg);
		}
		100% {
			transform: none;
		}
	}
</style>
