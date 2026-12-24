<script lang="ts">
	// Which showcase to go to: by night, the best first, from what was rated.
	import { goto } from '$app/navigation';
	import { call } from '#lib/client.js';
	import { day, join, words } from '#lib/show.js';
	import type { Showcase } from '#lib/types.js';
	import Armadillo from '#lib/components/Armadillo.svelte';
	import Track from '#lib/components/Track.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const link = (o: { year?: number | string; of?: string }) => `/showcases?year=${o.year ?? data.year}${(o.of ?? data.of) === 'crew' ? '&of=crew' : ''}`;
	const open = (s: Showcase) => `/showcases/${s.id}?from=${encodeURIComponent(link({}))}`;
	const nights = $derived.by(() => {
		const out: { date: string | null; bills: Showcase[] }[] = [];
		for (const s of data.showcases) {
			if (s.standing.score === null) continue;
			if (!out.length || out[out.length - 1].date !== s.date) out.push({ date: s.date, bills: [] });
			out[out.length - 1].bills.push(s);
		}
		return out;
	});
	const few = $derived(data.showcases.filter((s) => s.standing.score === null));
	const leftOut = $derived(data.showcases.some((s) => s.standing.left_out > 0));
	const unrated = (s: Showcase) => s.acts.some((a) => a.item && !a.item.rating);
	const rated = (s: Showcase) => `${s.standing.counted} of ${s.standing.acts} rated${data.of === 'crew' ? ' by all' : ''}`;

	let error = $state('');
	async function hear(s: Showcase) {
		error = '';
		try {
			const { id } = await call<{ id: number }>('POST', `/me/showcases/${s.id}/list`, { what: 'rest' });
			await goto(`/l/${id}/1`);
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		}
	}
</script>

<svelte:head><title>Showcases {data.year}</title></svelte:head>

<main class="page">
	<header class="row top">
		<a class="button plain" href="/" aria-label="Home">‹</a>
		<h1 class="grow">Showcases</h1>
		<Armadillo />
	</header>

	<div class="row">
		{#if data.crew}
			<nav class="tabs grow" aria-label="Whose ratings">
				<a href={link({ of: 'me' })} aria-current={data.of === 'me' ? 'true' : undefined} data-sveltekit-replacestate>Mine</a>
				<a href={link({ of: 'crew' })} aria-current={data.of === 'crew' ? 'true' : undefined} data-sveltekit-replacestate>{data.crew.name}</a>
			</nav>
		{:else}
			<p class="grow muted small">Ranked by what you rated.</p>
		{/if}
		<select aria-label="Year" value={String(data.year)} onchange={(e) => goto(link({ year: e.currentTarget.value }), { replace: true })}>
			{#each data.years as y (y)}<option value={String(y)}>{y}</option>{/each}
		</select>
	</div>

	{#if error}<p class="skip" role="alert">{error}</p>{/if}
	{#if data.of === 'crew' && leftOut}
		<p class="muted small">Acts you have not rated yet are left out here, so that this doesn't tell what the others think of them.</p>
	{/if}

	{#each nights as n (n.date)}
		<section aria-label={n.date ? day(n.date) : 'No date yet'}>
			<h2>{n.date ? day(n.date) : 'No date yet'}</h2>
			<ol>
				{#each n.bills as s (s.id)}
					<li>
						<a href={open(s)}>
							<strong>{s.name}</strong>
							<span class="small">{join(s.start_time, s.venue)}</span>
							<span class="row small"><Track value={s.standing.score!} /><span class="muted">{words(s.standing.score!)}</span></span>
							<span class="muted small">{join(s.standing.musts ? `${s.standing.musts} ${s.standing.musts === 1 ? 'must' : 'musts'}` : null, rated(s))}</span>
						</a>
					</li>
				{/each}
			</ol>
		</section>
	{/each}

	{#if few.length}
		<section aria-label="Not heard enough yet">
			<h2>Not heard enough yet</h2>
			<p class="muted small">With two rated acts a showcase gets its place.</p>
			<ul>
				{#each few as s (s.id)}
					<li class="row">
						<a class="grow" href={open(s)}>
							<strong>{s.name}</strong>
							<span class="small">{join(s.date && day(s.date), s.start_time, s.venue)}</span>
							<span class="muted small">{rated(s)}</span>
						</a>
						{#if unrated(s)}<button aria-label="Hear the rest of {s.name}" onclick={() => hear(s)}>Hear the rest</button>{/if}
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if !data.showcases.length}
		<p class="muted">No lineups for {data.year} yet. SXSW usually publishes them in February; they appear here then.</p>
	{/if}
</main>

<style>
	section { display: grid; gap: 0.4rem; grid-template-columns: minmax(0, 1fr); }
	li { border-bottom: 1px solid var(--line); padding: 0.6rem 0; }
	li a { color: inherit; text-decoration: none; display: grid; gap: 0.15rem; min-height: var(--tap); }
	ol { counter-reset: place; }
	ol li { counter-increment: place; display: grid; grid-template-columns: 2rem minmax(0, 1fr); }
	ol li::before { content: counter(place); font-weight: 800; font-size: 1.2rem; color: var(--accent); }
	.tabs { display: flex; border: 1px solid var(--line); border-radius: var(--radius); overflow: hidden; }
	.tabs a { flex: 1; min-height: var(--tap); display: grid; place-items: center; color: inherit; text-decoration: none; overflow-wrap: anywhere; }
	.tabs a[aria-current='true'] { background: var(--action); color: var(--on-action); font-weight: 600; }
</style>
