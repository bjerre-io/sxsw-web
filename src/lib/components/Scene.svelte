<script lang="ts">
	// The armadillo and the bjerre.io otter afloat on the sound water, at the foot of a band.
	import Armadillo from '#lib/components/Armadillo.svelte';

	const wave = (y: number) => `M-1600 ${y} q16 -10 32 0 ${'t32 0 '.repeat(112)} V160 H-1600 Z`;
</script>

<svg class="scene" viewBox="0 0 390 96" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
	<g class="bob"><Armadillo x={28} y={15} width={150} /></g>
	<g class="bob late">
		<svg x="258" y="2" width="104" height="104" viewBox="24 60 208 208">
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
		</svg>
	</g>
	<path class="water" d={wave(76)} />
	<path class="deep" d={wave(87)} />
</svg>

<style>
	.scene { display: block; width: 100%; height: 96px; overflow: visible; }
	.water { fill: #783d9f; }
	.deep { fill: var(--night); opacity: 0.55; }
	@media (prefers-reduced-motion: no-preference) {
		.bob { animation: bob 5s ease-in-out infinite; }
		.late { animation-delay: -2.2s; }
	}
	@keyframes bob { 50% { transform: translateY(4px); } }
</style>
