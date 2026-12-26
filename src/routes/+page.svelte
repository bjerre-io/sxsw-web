<script lang="ts">
	// What one can do here, as colourful icons; then the list to go on with, and the others.
	import { onMount } from 'svelte';
	import { MODES } from '#lib/types.js';
	import { Together } from '#lib/together.svelte.js';
	import Activity, { COLOURS } from '#lib/components/Activity.svelte';
	import Invitations from '#lib/components/Invitations.svelte';
	import NowPlaying from '#lib/components/NowPlaying.svelte';
	import Scene from '#lib/components/Scene.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const others = $derived(data.crew?.members.filter((m) => !m.you).map((m) => m.name) ?? []);
	const together = new Together(() => 15000);
	onMount(() => (others.length && data.user?.listens ? together.watch() : undefined));

	const crew = $derived.by(() => {
		const s = together.session;
		if (!data.crew) return { label: 'Start or join a crew', sub: data.user?.listens ? 'Rate and listen together' : 'Rate together', href: '/crew' };
		if (!others.length) return { label: 'Invite someone', sub: `to ${data.crew.name}`, href: '/crew' };
		if (!data.user?.listens) return { label: 'Rate together', sub: `with ${others.join(', ')}`, href: '/together' };
		if (s && !s.you) return { label: 'Join in', sub: `${s.leader} leads`, href: '/follow' };
		return { label: 'Listen together', sub: s ? 'You lead' : `with ${others.join(', ')}`, href: '/crew' };
	});
	const musts = $derived(data.finds.reduce((n, f) => n + f.must, 0));
	const maybes = $derived(data.finds.reduce((n, f) => n + f.maybe, 0));
	const howMany = (m: (typeof MODES)[number]) => {
		const n = data.counts[m.mode];
		const r = rated(m);
		if (n && r) return r === n ? `all ${n} rated` : `${r} of ${n} rated`;
		return n ? `${n} ${n === 1 ? m.one : m.many}` : 'none yet';
	};
	/** Not more than there are: one that was rated may have left the lineup. */
	const rated = (m: (typeof MODES)[number]) => Math.min(data.counts[m.mode], data.finds.find((f) => f.mode === m.mode)?.rated ?? 0);
	const some = (n: number, one: string) => (n ? `${n} ${n === 1 ? one : one + 's'}` : null);
	const found = $derived(data.finds.find((f) => f.must + f.maybe)?.mode ?? 'music');

	const current = $derived(data.lists.find((l) => l.count > l.rated)); // nothing to go on with in one that is all rated
	const rest = $derived(data.lists.filter((l) => l !== current));
</script>

{#snippet tile(name: keyof typeof COLOURS, label: string, sub: string, href: string, done?: { of: number; rated: number })}
	<a class="tile" {href} style:--c={COLOURS[name][0]}>
		<Activity {name} />
		<strong>{label}</strong>
		<span class="muted small">{sub}</span>
		{#if done?.of}<progress max={done.of} value={done.rated} aria-hidden="true"></progress>{/if}
	</a>
{/snippet}

<main class="page">
	<header class="top">
		<div class="row">
			<h1 class="grow">SXSW</h1>
			<form method="POST" action="/auth/logout"><button class="plain small muted" title="Signed in as {data.user?.name}">Sign out</button></form>
		</div>
		<Scene alone />
	</header>

	<Invitations invites={data.invites} />
	{#if data.user?.listens}<NowPlaying {together} />{/if}

	<nav aria-label="What to do">
		<div class="tiles">
			{#each MODES as m (m.mode)}
				{@render tile(m.mode, m.label, howMany(m), `/explore?mode=${m.mode}&year=${data.year}`, { of: data.counts[m.mode], rated: rated(m) })}
			{/each}
		</div>
		<div class="tiles">
			{@render tile('crew', crew.label, crew.sub, crew.href)}
			{@render tile('finds', 'Review finds', [some(musts, 'must'), some(maybes, 'maybe')].filter(Boolean).join(', ') || 'nothing yet', `/picks?mode=${found}&year=${data.year}`)}
			{#if data.showcases}{@render tile('showcases', 'Showcases', 'by what you rated', `/showcases?year=${data.year}`)}{/if}
		</div>
	</nav>

	{#if data.lists.length}
		<section aria-label="Your lists">
			<h2>Your lists</h2>
			<ul>
				{#if current}
					<li class="current" style:--c={COLOURS[current.mode][0]}>
						<a class="row go" href="/l/{current.id}/{current.index ?? 1}">
							<Activity name={current.mode} size={48} />
							<span class="grow"><span class="small cont">Continue</span> <strong>{current.name}</strong></span>
							<span class="arrow" aria-hidden="true">›</span>
						</a>
						<progress max={current.count} value={current.rated} aria-label="Rated"></progress>
						<div class="row small">
							<span class="grow muted">{current.rated} of {current.count} rated{#if current.shared}{current.mine ? ' · shared' : ` · from ${current.by}`}{/if}{#if current.arrived}{' · '}<span class="new">{current.arrived} new</span>{/if}</span>
							<a class="see" href="/l/{current.id}">See the list</a>
						</div>
					</li>
				{/if}
				{#each rest as l (l.id)}
					<li>
						<a class="row other" href="/l/{l.id}">
							<Activity name={l.mode} size={32} />
							<span class="grow"><strong>{l.name}</strong>{#if l.shared}<span class="muted small">{l.mine ? ' · shared' : ` · from ${l.by}`}</span>{/if}</span>
							{#if l.arrived}<span class="new small">{l.arrived} new</span>{/if}
							<span class="muted small">{l.rated} of {l.count} rated</span>
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{:else}
		<p class="muted">Choose music, films or speakers to make your first list, then go through it one at a time.</p>
	{/if}

	<p class="by muted small"><img src="/icons/otter.svg" alt="" width="28" height="28" /> bjerre.io</p>
</main>

<style>
	.top { padding-bottom: 5px; }
	.top h1 { font-size: 2.1rem; font-weight: 900; letter-spacing: 0.02em; }
	nav, section { display: grid; gap: 0.6rem; grid-template-columns: minmax(0, 1fr); }
	.tiles { display: grid; gap: 0.6rem; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); }
	.tile {
		display: grid; justify-items: center; align-content: start; gap: 0.1rem; padding: 0.8rem 0.4rem 0.7rem; text-align: center; line-height: 1.25;
		color: inherit; text-decoration: none; border-radius: 18px; border: 1px solid var(--line); background: var(--bg2); touch-action: manipulation;
		background: color-mix(in srgb, var(--c) 13%, var(--bg)); border-color: color-mix(in srgb, var(--c) 45%, var(--bg));
	}
	.tile strong { margin-top: 0.4rem; }
	.tile progress { width: 84%; margin-top: 0.35rem; align-self: end; }
	.tile :global(svg) { transition: transform 0.15s; }
	.tile:active :global(svg) { transform: scale(0.94); }
	.current { padding: 0.8rem 0.9rem 0.3rem; border-radius: 18px; border: 1px solid var(--line); background: var(--bg2); background: color-mix(in srgb, var(--c) 13%, var(--bg)); border-color: color-mix(in srgb, var(--c) 45%, var(--bg)); display: grid; gap: 0.5rem; }
	.go { gap: 0.8rem; color: inherit; text-decoration: none; }
	.go strong { font-size: 1.1rem; line-height: 1.25; display: block; }
	.cont { color: var(--accent); font-weight: 700; }
	.arrow { font-size: 1.6rem; line-height: 1; color: var(--muted); }
	progress { appearance: none; width: 100%; height: 7px; border: 0; border-radius: 4px; overflow: hidden; background: var(--line); }
	progress::-webkit-progress-bar { background: var(--line); }
	progress::-webkit-progress-value { background: var(--c); }
	progress::-moz-progress-bar { background: var(--c); }
	.see { min-height: var(--tap); display: flex; align-items: center; }
	.other { gap: 0.7rem; min-height: 52px; padding: 0.4rem 0; border-bottom: 1px solid var(--line); color: inherit; text-decoration: none; }
	.new { color: var(--accent); font-weight: 700; white-space: nowrap; }
	.by { display: flex; align-items: center; justify-content: center; gap: 0.5rem; }
	@media (prefers-reduced-motion: reduce) { .tile :global(svg) { transition: none; } }
</style>
