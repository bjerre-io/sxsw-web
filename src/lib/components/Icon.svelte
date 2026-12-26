<script lang="ts" module>
	// The app's symbols, drawn: as characters they are missing where no font has them (the
	// installed app of one phone had neither stars nor the cross).
	const HEART = 'M12 20C5 15 3 11.5 3 8.5A4.7 4.7 0 0 1 12 6.6A4.7 4.7 0 0 1 21 8.5C21 11.5 19 15 12 20z';
	const PATHS = {
		must: HEART,
		maybe: HEART, // half filled, below
		skip: 'M6 6l12 12M18 6L6 18',
		note: 'M4 20l1-4.6L16.2 4.2a1.9 1.9 0 0 1 2.7 0l.9.9a1.9 1.9 0 0 1 0 2.7L8.6 19zM14.2 6.2l3.6 3.6',
		more: 'M5 12h.01M12 12h.01M19 12h.01',
		drag: 'M4 7h16M4 12h16M4 17h16',
		tv: 'M3 5.5h18V17H3zM8.5 20.5h7',
		left: 'M20 12H4M10.5 5.5L4 12l6.5 6.5',
		right: 'M4 12h16M13.5 5.5L20 12l-6.5 6.5',
		onward: 'M5 5.5l9.5 6.5l-9.5 6.5zM18.5 5.5v13',
		back: 'M14.5 5L7.5 12l7 7',
		home: 'M3.5 11.5L12 4l8.5 7.5M6 9.8V20h12V9.8M10 20v-5.5h4V20',
		globe: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M3 12h18M12 3c5 5.5 5 12.5 0 18c-5-5.5-5-12.5 0-18',
		sound: 'M4 9.5v5h3.5L12.5 19V5L7.5 9.5zM16 9a4.2 4.2 0 0 1 0 6M18.6 6.4a8 8 0 0 1 0 11.2',
		muted: 'M4 9.5v5h3.5L12.5 19V5L7.5 9.5zM16.5 9.5l5 5M21.5 9.5l-5 5'
	};
	const FILLED: Partial<Record<Icon, string>> = { must: HEART, maybe: 'M12 20C5 15 3 11.5 3 8.5A4.7 4.7 0 0 1 12 6.6z' };
	export type Icon = keyof typeof PATHS;
</script>

<script lang="ts">
	let { name }: { name: Icon } = $props();
</script>

<svg viewBox="0 0 24 24" width="1.15em" height="1.15em" aria-hidden="true" data-icon={name} fill="none" stroke="currentColor" stroke-width={name === 'more' ? 3.6 : name === 'skip' ? 3 : 2} stroke-linecap="round" stroke-linejoin="round"><path d={PATHS[name]} />{#if FILLED[name]}<path d={FILLED[name]} fill="currentColor" stroke="none" />{/if}</svg>

<style>
	svg { flex: none; vertical-align: -0.2em; }
</style>
