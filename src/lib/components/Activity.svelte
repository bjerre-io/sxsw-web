<script lang="ts" module>
	// What one can do here, as colourful icons: one colour each, over the sound water.
	export const COLOURS = {
		music: ['#ff2e63', '#d91a4c'],
		films: ['#ff7a1a', '#e25f04'],
		speakers: ['#ffd000', '#f2ab00'],
		crew: ['#8a4ab5', '#6c3392'],
		finds: ['#12a67c', '#0a8562'],
		showcases: ['#3b82f6', '#2264d1']
	} as const;
	export type Activity = keyof typeof COLOURS;
	const STAR = 'M12 2.8l2.85 5.9 6.45.9-4.7 4.5 1.15 6.45L12 17.45l-5.75 3.1L7.4 14.1 2.7 9.6l6.45-.9z';
</script>

<script lang="ts">
	let { name, size = 64 }: { name: Activity; size?: number } = $props();
	const [colour, water] = $derived(COLOURS[name]);
	const NIGHT = '#1f1f41';
</script>

<svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" data-activity={name}>
	<rect width="64" height="64" fill={colour} />
	<path d="M-4 50q8 -6 16 0t16 0t16 0t16 0t16 0V64H-4z" fill={water} />
	{#if name === 'music'}
		<circle cx="26" cy="36" r="17" fill={NIGHT} />
		<path d="M14 36a12 12 0 0 1 12 -12M38 36a12 12 0 0 1 -12 12M18.5 36a7.5 7.5 0 0 1 7.5 -7.5M33.5 36a7.5 7.5 0 0 1 -7.5 7.5" fill="none" stroke="#6d66a8" stroke-width="1.6" stroke-linecap="round" />
		<circle cx="26" cy="36" r="5" fill="#ffd000" />
		<circle cx="26" cy="36" r="1.5" fill={NIGHT} />
		<g fill="#fff" stroke={colour} stroke-width="2.5" paint-order="stroke" stroke-linejoin="round">
			<path d="M37 12.5L54 9V31a5 4.2 -20 1 1 -3.4 -4V16.6L40.4 18.7V35a5 4.2 -20 1 1 -3.4 -4z" />
		</g>
	{:else if name === 'films'}
		<rect x="13" y="28" width="38" height="24" rx="4" fill={NIGHT} />
		<path d="M28 33.5l11 6.5l-11 6.5z" fill="#ffd000" stroke="#ffd000" stroke-width="1.5" stroke-linejoin="round" />
		<g transform="rotate(-13 14 27)">
			<rect x="13" y="18" width="38" height="8.5" rx="2" fill="#fff" />
			<path d="M18 26.5l5 -8.5h6l-5 8.5zM30 26.5l5 -8.5h6l-5 8.5zM42 26.5l5 -8.5h4v3.5l-3 5z" fill={NIGHT} />
		</g>
		<circle cx="16" cy="27.5" r="2.2" fill="#ffd000" />
	{:else if name === 'speakers'}
		<path d="M32 45v7M23.5 53h17" stroke={NIGHT} stroke-width="4" stroke-linecap="round" />
		<path d="M19 30a13 13 0 0 0 26 0" fill="none" stroke={NIGHT} stroke-width="4" stroke-linecap="round" />
		<rect x="23.5" y="9" width="17" height="29" rx="8.5" fill="#ff2e63" />
		<path d="M23.5 24h17v5.500a8.5 8.5 0 0 1 -17 0z" fill={NIGHT} />
		<path d="M28 15.500h8M27.5 19.500h9" stroke="#fff" stroke-width="2" stroke-linecap="round" />
		<path d="M12.5 17q-3.5 5 0 10M51.5 17q3.5 5 0 10" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" />
	{:else if name === 'crew'}
		{#each [{ x: 19, y: 27, skin: '#ffd000', top: '#ff7a1a' }, { x: 45, y: 32, skin: '#ff8fab', top: '#62dc9f' }] as p (p.x)}
			<path d="M{p.x - 13} 64V{p.y + 21}a13 13 0 0 1 26 0V64z" fill={p.top} />
			<circle cx={p.x} cy={p.y} r="10" fill={p.skin} />
			<path d="M{p.x - 11} {p.y}a11 11 0 0 1 22 0" fill="none" stroke="#fff" stroke-width="3" />
			<rect x={p.x - 14} y={p.y - 2.5} width="6" height="9" rx="2.5" fill={NIGHT} />
			<rect x={p.x + 8} y={p.y - 2.5} width="6" height="9" rx="2.5" fill={NIGHT} />
			<path d="M{p.x - 3.5} {p.y}h.01M{p.x + 3.5} {p.y}h.01" stroke={NIGHT} stroke-width="2.6" stroke-linecap="round" />
			<path d="M{p.x - 3.5} {p.y + 4}q3.5 3 7 0" fill="none" stroke={NIGHT} stroke-width="1.8" stroke-linecap="round" />
		{/each}
	{:else if name === 'finds'}
		<path d="M41 41L52 52" stroke={NIGHT} stroke-width="8" stroke-linecap="round" />
		<circle cx="28" cy="28" r="17" fill="#fff" stroke={NIGHT} stroke-width="4.5" />
		<path transform="translate(14.8 14.5) scale(1.1)" d={STAR} fill="#ffb700" stroke="#ff7a1a" stroke-width="1.4" stroke-linejoin="round" />
	{:else}
		<g transform="rotate(-14 32 32)">
			<path d="M11 21h42v7a4.5 4.5 0 0 0 0 9v7H11v-7a4.5 4.5 0 0 0 0 -9z" fill="#fff" />
			<path d="M41.5 22.500v21" stroke={NIGHT} stroke-width="2" stroke-dasharray="2.6 2.8" />
			<path transform="translate(15.5 21.5) scale(.92)" d={STAR} fill="#ff2e63" />
			<path d="M47 27v11" stroke="#ffd000" stroke-width="4" stroke-linecap="round" />
		</g>
	{/if}
</svg>

<style>
	svg { flex: none; display: block; border-radius: 28%; }
</style>
