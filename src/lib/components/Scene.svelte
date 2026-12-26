<script lang="ts">
	// The armadillo and the bjerre.io otter afloat on the sound water, at the foot of a band.
	// The otter likes the music: it dives, comes up beside the armadillo and is off with the
	// headphones. The next time it brings them back. On a tap, and with `alone` once by itself.
	import { onMount } from 'svelte';
	import Armadillo from '#lib/components/Armadillo.svelte';

	let { alone = false }: { alone?: boolean } = $props();
	const wave = (y: number) => `M-1600 ${y} q16 -10 32 0 ${'t32 0 '.repeat(112)} V160 H-1600 Z`;

	type Place = 'home' | 'down' | 'near-down' | 'near';
	let place: Place = $state('home');
	let stolen = $state(false);
	let startled = $state(false);
	let reaching = $state(false);
	let timers: ReturnType<typeof setTimeout>[] = [];
	const busy = $derived(place !== 'home');

	function prank() {
		if (busy) return;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
			stolen = !stolen;
			return;
		}
		const steps: [number, () => void][] = [
			[0, () => (place = 'down')],
			[380, () => (place = 'near-down')],
			[750, () => ((place = 'near'), (reaching = true))],
			[1000, () => (startled = !stolen)],
			[1500, () => ((stolen = !stolen), (reaching = false))],
			[2100, () => (place = 'near-down')],
			[2480, () => (place = 'down')],
			[2700, () => (startled = false)],
			[2850, () => (place = 'home')]
		];
		timers = steps.map(([at, f]) => setTimeout(f, at));
	}
	onMount(() => {
		if (alone) {
			let seen = true;
			try {
				seen = !!sessionStorage.getItem('otter');
				sessionStorage.setItem('otter', '1');
			} catch {
				/* private mode: not by itself */
			}
			if (!seen && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
				const first = setTimeout(prank, 2500);
				return () => (clearTimeout(first), timers.forEach(clearTimeout));
			}
		}
		return () => timers.forEach(clearTimeout);
	});
</script>

<button type="button" class="scene" aria-label="Tease the otter" onclick={prank}>
	<svg viewBox="0 0 390 96" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
		<g class={['jump', startled && 'up']}>
			<g class="bob">
				<!-- Its floatie: a blown-up saguaro, valve and all. -->
				<g fill="none" stroke-linecap="round">
					<path d="M8 40V50Q8 57 16 57H22M38 32V42Q38 49 30 49H22M22 80V24" stroke="#1f7d4f" stroke-width="14" />
					<path d="M8 40V50Q8 57 16 57H22M38 32V42Q38 49 30 49H22M22 80V24" stroke="#35b273" stroke-width="11" />
					<path d="M19 26V66M6 41V49M36 33V41" stroke="#8fe3b4" stroke-width="2" />
					<path d="M25 30l3 -1M25 38l3 1M25 64l3 -1M11 42l2 -1M40 38l2 1" stroke="#fff" stroke-width="1.3" />
				</g>
				{#each [0, 72, 144, 216, 288] as turn (turn)}<ellipse cx="22" cy="11" rx="3" ry="4.6" fill="#ff6d90" transform="rotate({turn} 22 15)" />{/each}
				<circle cx="22" cy="15" r="2.6" fill="#ffd000" />
				<rect x="8" y="65" width="186" height="26" rx="13" fill="#35b273" stroke="#1f7d4f" stroke-width="1.5" />
				<path d="M20 69.5H182" stroke="#8fe3b4" stroke-width="2.5" stroke-linecap="round" />
				<path d="M34 74l3 3M62 73l-3 3M92 74l3 3M122 73l-3 3M152 74l3 3M176 73l-3 3" stroke="#fff" stroke-width="1.4" stroke-linecap="round" />
				<Armadillo x={32} y={-3} width={150} bare={stolen} mood={startled ? 'startled' : stolen ? 'sulking' : 'cool'} />
			</g>
		</g>
		{#if startled}<text class="huh" x="100" y="4">?!</text>{/if}
		<g class={['otter', place]}>
			<!-- On its back: tail, feet, belly, and the paws patting it. -->
			<path d="M352 84q16 -2 24 -14" fill="none" stroke="#5e4b40" stroke-width="8" stroke-linecap="round" />
			{#each [[346, 60], [360, 64]] as [x, y], i (i)}
				<g class={['foot', i && 'other']} style:transform-origin="{x}px {y + 14}px">
					<ellipse cx={x} cy={y} rx="6.5" ry="11" transform="rotate(14 {x} {y})" fill="#5e4b40" />
					<path d="M{x - 1} {y - 7}l-1 6m5 -5l-1 6" stroke="#3e3029" stroke-width="1.4" stroke-linecap="round" />
				</g>
			{/each}
			<path d="M244 104C244 74 254 56 280 56C318 54 356 58 368 84L370 104Z" fill="#6f5a4c" />
			<path d="M262 104C262 80 270 62 286 62C322 59 346 64 352 78C346 88 310 88 296 104Z" fill="#efe4d6" />
			<!-- Its arms, from the shoulders behind the head, the paws together on the belly. -->
			{#each [{ d: 'M288 60Q312 55 327 64', x: 328, y: 65 }, { d: 'M284 68Q302 79 316 70', x: 317, y: 69 }] as a, i (i)}
				{#if i || !reaching}
					<g class={['arm', i && 'other']}>
						<path d={a.d} fill="none" stroke="#5e4b40" stroke-width="8" stroke-linecap="round" />
						<ellipse cx={a.x} cy={a.y} rx="6.5" ry="5" fill="#5e4b40" stroke="#efe4d6" stroke-width="1" paint-order="stroke" />
						<path d="M{a.x + 2} {a.y - 2.5}l3 .6M{a.x + 2.5} {a.y + .8}l3 0" stroke="#3e3029" stroke-width="1.3" stroke-linecap="round" />
					</g>
				{/if}
			{/each}
			<g class="groove">
				<svg x="230" y="4" width="88" height="88" viewBox="24 60 208 208" overflow="visible">
    <!-- ears -->
    <circle cx="74" cy="90" r="22" fill="#5e4b40"/>
    <circle cx="182" cy="90" r="22" fill="#5e4b40"/>
    <circle cx="76" cy="92" r="11" fill="#3e3029"/>
    <circle cx="180" cy="92" r="11" fill="#3e3029"/>

    <!-- head -->
    <ellipse cx="128" cy="138" rx="80" ry="70" fill="#6f5a4c"/>
    <path d="M92 82 q8 -8 14 -2 q6 -10 14 -4 q8 -8 14 0" fill="none" stroke="#5e4b40" stroke-width="4" stroke-linecap="round"/>

    <!-- cream face -->
    <ellipse cx="100" cy="164" rx="34" ry="27" fill="#efe4d6"/>
    <ellipse cx="156" cy="164" rx="34" ry="27" fill="#efe4d6"/>
    <ellipse cx="128" cy="178" rx="40" ry="26" fill="#efe4d6"/>

    <!-- eyes -->
    <circle cx="96" cy="126" r="15" fill="#141225"/>
    <circle cx="160" cy="126" r="15" fill="#141225"/>
    <circle cx="101" cy="120" r="5.5" fill="#ffffff"/>
    <circle cx="165" cy="120" r="5.5" fill="#ffffff"/>
    <circle cx="91" cy="131" r="2.2" fill="#ffffff"/>
    <circle cx="155" cy="131" r="2.2" fill="#ffffff"/>

    <!-- nose -->
    <path d="M110 148 q18 -8 36 0 q0 14 -18 18 q-18 -4 -18 -18 Z" fill="#1b1720"/>
    <ellipse cx="122" cy="150" rx="5" ry="2.5" fill="#ffffff" opacity="0.5"/>

    <!-- mouth + tongue -->
    <path d="M128 166 v7" stroke="#1b1720" stroke-width="3" stroke-linecap="round"/>
    <path d="M118 178 q5 9 10 0 q5 9 10 0" fill="#e58a9a" stroke="#1b1720" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="M112 172 q8 8 16 1 q8 7 16 -1" fill="none" stroke="#1b1720" stroke-width="3" stroke-linecap="round"/>

    <!-- whisker dots -->
    <g fill="#8c7a6c">
      <circle cx="98" cy="166" r="2"/><circle cx="90" cy="172" r="2"/><circle cx="100" cy="176" r="2"/>
      <circle cx="158" cy="166" r="2"/><circle cx="166" cy="172" r="2"/><circle cx="156" cy="176" r="2"/>
    </g>
    <!-- whiskers -->
    <g stroke="#d6cceb" stroke-width="2.2" stroke-linecap="round" fill="none">
      <path d="M86 166 q-26 -8 -52 -4"/>
      <path d="M84 173 q-26 -1 -52 6"/>
      <path d="M86 180 q-22 6 -44 18"/>
      <path d="M170 166 q26 -8 52 -4"/>
      <path d="M172 173 q26 -1 52 6"/>
      <path d="M170 180 q22 6 44 18"/>
    </g>
					{#if stolen}
						<path d="M52 128 C52 34 204 34 204 128" fill="none" stroke="var(--night)" stroke-width="22" />
						<path d="M52 128 C52 34 204 34 204 128" fill="none" stroke="#ff2e63" stroke-width="12" />
						{#each [50, 206] as x (x)}<circle cx={x} cy="132" r="25" fill="var(--night)" /><circle cx={x} cy="132" r="20" fill="#ff2e63" /><circle cx={x} cy="132" r="7" fill="var(--night)" />{/each}
					{/if}
				</svg>
			</g>
			{#if reaching}
				<path d="M256 78Q236 76 219 53" fill="none" stroke="#5e4b40" stroke-width="12" stroke-linecap="round" />
				<circle cx="218" cy="52" r="7.5" fill="#5e4b40" />
			{/if}
		</g>
		{#if !busy}
			<!-- From whoever has the music. Drawn: not every font has notes. -->
			<g transform="translate({stolen ? 316 : 150} {stolen ? 34 : 28})">
				{#each [0, 1, 2] as n (n)}
					<g class="note" style:animation-delay="{n * -1.1}s" style:--x="{[10, -8, 18][n]}px"><path d="M0 0a4 3 0 1 1 -1.6 -2.4V-14l8 -2.4v4l-6.4 2z" fill={['#ffd000', '#ff7a1a', '#c3a3ff'][n]} /></g>
				{/each}
			</g>
		{/if}
		<path class="water" d={wave(76)} />
		<path class="deep" d={wave(87)} />
	</svg>
</button>

<style>
	.scene { display: block; width: 100%; min-height: 0; padding: 0; border: 0; border-radius: 0; background: none; -webkit-tap-highlight-color: transparent; }
	svg { display: block; }
	.scene > svg { width: 100%; height: 104px; overflow: visible; }
	.water { fill: #783d9f; }
	.deep { fill: var(--night); opacity: 0.55; }
	.huh { fill: #ffd000; font: 900 22px system-ui, sans-serif; }
	.down { transform: translate(0, 115px); }
	.near-down { transform: translate(-72px, 115px); }
	.near { transform: translate(-72px, 0); }
	.note { opacity: 0; }
	@media (prefers-reduced-motion: no-preference) {
		.otter { transition: transform 0.36s cubic-bezier(0.4, 0, 0.5, 1); }
		.near, .home { transition-timing-function: cubic-bezier(0.3, 1.6, 0.6, 1); } /* pops up */
		.jump { transition: transform 0.18s ease-out; }
		.up { transform: translate(-7px, -5px); }
		.bob { animation: bob 5s ease-in-out infinite; }
		.groove { animation: groove 1.1s ease-in-out infinite; transform-origin: 274px 82px; }
		.arm { animation: pat 1.1s ease-in-out infinite; transform-origin: 288px 64px; }
		.foot { animation: kick 1.1s ease-in-out infinite; }
		.other { animation-direction: reverse; }
		.note { animation: note 3.3s linear infinite; }
	}
	@keyframes bob { 50% { transform: translateY(4px); } }
	@keyframes groove { 0%, 100% { transform: rotate(-4deg); } 50% { transform: rotate(4deg) translateY(2px); } }
	@keyframes pat { 50% { transform: rotate(-7deg); } }
	@keyframes kick { 0%, 100% { transform: rotate(-9deg); } 50% { transform: rotate(9deg); } }
	@keyframes note { 0% { opacity: 0; transform: none; } 25% { opacity: 1; } 100% { opacity: 0; transform: translate(var(--x), -40px) rotate(14deg); } }
</style>
