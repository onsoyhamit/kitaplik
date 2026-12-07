<script lang="ts" module>
	const PATHS = {
		books: 'M5 4h4v16H5zM9 4h4v16H9zM14.5 5.2l3.8-1 3.7 14.6-3.8 1z',
		swap: 'M7 7h11l-3-3M17 17H6l3 3',
		plus: 'M12 5v14M5 12h14',
		note: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5',
		user: 'M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 21c1.5-4 4.5-6 8-6s6.5 2 8 6',
		eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z',
		eyeOff:
			'M3 3l18 18M10.6 5.1A10.6 10.6 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3 3.8M6.6 6.6C3.7 8.4 2 12 2 12s3.5 7 10 7c1.6 0 3-.4 4.3-1M9.9 9.9a3 3 0 0 0 4.2 4.2',
		mail: 'M3 6h18v12H3zM3 7l9 6 9-6',
		back: 'M15 5l-7 7 7 7',
		search: 'M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM20 20l-4-4',
		sort: 'M4 6h13M4 12h9M4 18h5M18 9v11M15 17l3 3 3-3',
		edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
		trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
		external: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
		shelf: 'M4 4v16M20 4v16M4 9h16M4 15h16',
		restore: 'M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4',
		scan: 'M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M8 9v6M11 9v6M13 9v6M16 9v6',
		close: 'M6 6l12 12M18 6L6 18',
		grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
		chart: 'M4 20h16M7 20v-6M12 20V6M17 20v-9',
		chevron: 'M9 6l6 6-6 6',
		down: 'M6 9l6 6 6-6',
		database:
			'M12 4c4 0 7 1 7 3s-3 3-7 3-7-1-7-3 3-3 7-3zM5 7v10c0 2 3 3 7 3s7-1 7-3V7M5 12c0 2 3 3 7 3s7-1 7-3',
		info: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM12 11v6M12 7.5v.5',
		lock: 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3',
		palette:
			'M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.5-2-.6-1.3.2-2.5 1.7-2.5H18a3 3 0 0 0 3-3c0-6-4-10.5-9-10.5zM7.5 11.5h.1M11 7.5h.1M16 9h.1'
	} as const;
	export type IconName = keyof typeof PATHS;
</script>

<script lang="ts">
	let { name, size = 22 }: { name: IconName; size?: number } = $props();
</script>

<svg class="i" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
	<path d={PATHS[name]} />
</svg>

<style>
	.i {
		flex: none;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.8;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
