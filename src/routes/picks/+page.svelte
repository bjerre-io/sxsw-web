<script module lang="ts">
	// Where the page was left for a card, to be there again on coming back.
	let left = { address: '', y: 0 };
</script>

<script lang="ts">
	// Musts and maybes, best first: the person's own, or their crew's.
	import { afterNavigate, beforeNavigate, goto } from '$app/navigation';
	import { page } from '$app/state';
	import { genresOf, narrow, NO_GENRE, picksQuery, readNarrow, type Narrow, type Picked, type Whose } from '#lib/picks.js';
	import { words } from '#lib/show.js';
	import { MODES, modeOf, type Item, type Shared } from '#lib/types.js';
	import ItemRow from '#lib/components/ItemRow.svelte';
	import Opinions from '#lib/components/Opinions.svelte';
	import Star from '#lib/components/Star.svelte';
	import Track from '#lib/components/Track.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const whose = $derived(data.whose);
	const mode = $derived(modeOf(whose.mode));
	const n = $derived(readNarrow(page.url.searchParams));
	const shown = $derived(narrow(data.picks, n));
	const several = $derived(data.crew && data.crew.members.length > 1 ? data.crew : null);

	const SHOWS = [
		{ show: null, label: 'All' },
		{ show: 'must', label: 'Must' },
		{ show: 'maybe', label: 'Maybe' }
	] as const;
	const sections = $derived(SHOWS.flatMap(({ show, label }) => (show ? [{ show, label, picks: shown.filter((p) => p.under === show) }] : [])).filter((s) => s.picks.length));
	// Each filter offers what the others leave.
	const STARS = [
		{ stars: 5, label: '5 stars' },
		...[4, 3, 2].map((stars) => ({ stars, label: `${stars} stars and up` })),
		{ stars: 0, label: 'Without stars' }
	];
	const count = (other: Partial<Narrow>) => narrow(data.picks, { ...n, ...other }).length;
	const stars = $derived(STARS.map((s) => ({ ...s, count: count({ stars: s.stars }) })).filter((s) => s.count || s.stars === n.stars));
	const genres = $derived.by(() => {
		const all = genresOf(narrow(data.picks, { ...n, genre: null }));
		return n.genre === null || all.some((g) => g.genre === n.genre) ? all : [...all, { genre: n.genre, count: 0 }];
	});

	const link = (w: Partial<Whose>, f: Partial<Narrow> = {}) => `/picks?${picksQuery({ ...whose, ...w }, { ...n, ...f })}`;
	const choose = (f: Partial<Narrow>) => goto(link({}, f), { replace: true, reset: false });
	const card = (p: Picked) => `/picks/${whose.mode}/${p.item.id}?${picksQuery(whose, n)}`;

	const CARD = '/picks/[mode]/[id]';
	beforeNavigate((nav) => {
		if (nav.to?.route.id === CARD) left = { address: link({}), y: scrollY };
	});
	afterNavigate((nav) => {
		if (nav.type === 'link' && nav.from?.route.id === CARD && left.address === link({})) scrollTo(0, left.y);
	});
</script>

<svelte:head><title>Musts and maybes</title></svelte:head>

{#snippet row(p: Picked<Item | Shared>)}
	<li>
		<a class="row open" href={card(p)}><ItemRow item={p.item} /></a>
		{#if 'ratings' in p.item}
			<Opinions look={p.item} />
			{#if p.item.average !== null}
				<div class="row small">
					<Track value={p.item.average} />
					<span class="muted">{words(p.item.average)}{#if p.stars !== null}{' · '}<Star n={String(Math.round(p.stars * 10) / 10)} />{/if}</span>
				</div>
			{/if}
		{:else if p.item.rating?.note}
			<p class="muted small">“{p.item.rating.note}”</p>
		{/if}
	</li>
{/snippet}

<main class="page">
	<div class="row top">
		<a class="button plain" href="/?mode={whose.mode}&year={whose.year}" aria-label="Home">‹</a>
		<h1 class="grow">Musts and maybes</h1>
	</div>

	<div class="row">
		<nav class="tabs grow" aria-label="Mode">
			{#each MODES as m (m.mode)}<a href={link({ mode: m.mode }, { genre: null })} aria-current={m.mode === whose.mode ? 'true' : undefined} data-sveltekit-replacestate>{m.label}</a>{/each}
		</nav>
		<select aria-label="Year" value={String(whose.year)} onchange={(e) => goto(link({ year: Number(e.currentTarget.value) }, { genre: null }), { replace: true })}>
			{#each data.years as y (y)}<option value={String(y)}>{y}</option>{/each}
		</select>
	</div>
	{#if several}
		<nav class="tabs" aria-label="Whose">
			<a href={link({ crew: false })} aria-current={whose.crew ? undefined : 'true'} data-sveltekit-replacestate>Yours</a>
			<a href={link({ crew: true })} aria-current={whose.crew ? 'true' : undefined} data-sveltekit-replacestate>{several.name}</a>
		</nav>
	{/if}

	{#if data.picks.length}
		<div class="filter">
			<div class="chips" role="group" aria-label="Show">
				{#each SHOWS as s (s.show)}
					<a class="chip" href={link({}, { show: s.show })} aria-current={s.show === n.show ? 'true' : undefined} data-sveltekit-replacestate data-sveltekit-reset="false">{s.label} <span class="n">{count({ show: s.show })}</span></a>
				{/each}
			</div>
			<div class="row">
				<select class="grow" aria-label="Stars" value={String(n.stars ?? '')} onchange={(e) => choose({ stars: e.currentTarget.value === '' ? null : Number(e.currentTarget.value) })}>
					<option value="">Any stars</option>
					{#each stars as s (s.stars)}<option value={String(s.stars)}>{s.label} ({s.count})</option>{/each}
				</select>
				<select class="grow" aria-label="Genre" value={n.genre ?? ''} onchange={(e) => choose({ genre: e.currentTarget.value || null })}>
					<option value="">All genres</option>
					{#each genres as g (g.genre)}<option value={g.genre}>{g.genre === NO_GENRE ? 'No genre' : g.genre} ({g.count})</option>{/each}
				</select>
			</div>
		</div>
	{/if}

	{#if data.waiting || data.alone}
		<p class="muted small">
			Only what at least two of you rated is here.
			{#if data.alone}{data.alone} {data.alone === 1 ? 'is' : 'are'} rated by you alone.{/if}
			{#if data.waiting}<a href="/together?mode={whose.mode}&year={whose.year}">{data.waiting} {data.waiting === 1 ? 'waits' : 'wait'} for your rating</a>.{/if}
		</p>
	{/if}

	{#each sections as s (s.show)}
		<section aria-label={s.label}>
			<h2 class={s.show}>{s.label} <span class="muted small">{s.picks.length}</span></h2>
			<ol>{#each s.picks as p (p.item.id)}{@render row(p)}{/each}</ol>
		</section>
	{:else}
		{#if data.picks.length}
			<p class="muted">Nothing fits all of these. <a href={link({}, { show: null, stars: null, genre: null })} data-sveltekit-replacestate>Show all {data.picks.length}</a></p>
		{:else}
			<p class="muted">{whose.crew ? `No ${mode.one} that two of you rated is a must or a maybe yet.` : `You have rated no ${mode.one} of ${whose.year} must or maybe yet.`}</p>
		{/if}
	{/each}
</main>

{#if shown.length}
	<div class="go">
		<a class="button primary" href={card(shown[0])}>Go through {shown.length} {shown.length === 1 ? mode.one : mode.many}</a>
	</div>
{/if}

<style>
	.filter { display: grid; gap: 0.5rem; grid-template-columns: minmax(0, 1fr); }
	.filter select { width: 0; text-overflow: ellipsis; }
	section { display: grid; gap: 0.2rem; grid-template-columns: minmax(0, 1fr); }
	li { padding: 0.45rem 0; border-bottom: 1px solid var(--line); display: grid; gap: 0.35rem; grid-template-columns: minmax(0, 1fr); }
	li p { overflow-wrap: anywhere; white-space: pre-line; }
	.open { color: inherit; text-decoration: none; min-height: var(--tap); }
	.go { position: fixed; inset: auto 0 0; padding: 0.6rem 0.9rem calc(0.6rem + env(safe-area-inset-bottom)); background: var(--bg); border-top: 1px solid var(--line); }
	.go a { display: flex; max-width: 730px; margin: 0 auto; }
</style>
