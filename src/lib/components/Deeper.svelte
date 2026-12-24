<script lang="ts">
	// Listening deeper into one act: all its clips one after the other, its own pages
	// elsewhere, and the acts close to it. Rating here doesn't move on.
	import { refreshAll } from '$app/navigation';
	import { onMount, untrack } from 'svelte';
	import { call } from '#lib/client.js';
	import { Saver } from '#lib/saver.js';
	import { length, SITES, tabs } from '#lib/show.js';
	import { TRIAGES, type Artist, type Item, type Look, type Rating } from '#lib/types.js';
	import ItemRow from '#lib/components/ItemRow.svelte';
	import Opinions from '#lib/components/Opinions.svelte';
	import Armadillo from '#lib/components/Armadillo.svelte';
	import Press from '#lib/components/Press.svelte';
	import Player from '#lib/components/Player.svelte';
	import Star from '#lib/components/Star.svelte';

	interface Deep {
		card: Artist;
		rating: Rating | null;
		look: Look | null;
		listeners: Item[];
		sound: Item[];
		canWrite: boolean;
		from: string;
	}
	let { data }: { data: Deep } = $props();
	const act = $derived(data.card);
	const clips = $derived(tabs(act.videos, true));
	let chosen: string | null = $state(null);
	const now = $derived(clips.find((c) => c.id === chosen) ?? clips[0]);
	const links = $derived((act.links ?? []).filter((l) => SITES[l.site] && l.url.startsWith('https://')));
	const near = $derived(
		[
			{ title: 'Listeners also like', items: data.listeners },
			{ title: 'Sounds close to it', items: data.sound }
		].filter((g) => g.items.length)
	);

	// --- Rating ---
	let rating: Rating | null = $state(untrack(() => data.rating));
	let look: Look | null = $state(untrack(() => data.look));
	let problem = $state('');
	const path = untrack(() => `/me/ratings/artist/${data.card.id}`);
	const saver = new Saver(
		untrack(() => data.rating),
		async (r) => {
			const answer = await call<{ crew: Look | null }>('PUT', path, r);
			if (data.look) look = answer.crew;
		},
		(r, why) => {
			rating = r;
			problem = `Not saved. ${why.message}`;
		}
	);
	function rate(change: Partial<Rating>) {
		problem = '';
		const r = { triage: 'maybe', stars: null, note: null, note_shared: false, ...rating, ...change } as Rating;
		rating = r;
		saver.set(r);
	}
	onMount(() => () => {
		// The page that comes next may have been loaded before the save arrived.
		saver.busy?.finally(() => refreshAll());
	});

	// --- A clip that isn't theirs ---
	let asking = $state(false);
	let dropping = $state(false);
	async function drop() {
		const gone = now;
		dropping = true;
		problem = '';
		try {
			await call('DELETE', `/artists/${act.id}/videos/${gone.id}`);
			const i = clips.indexOf(gone);
			chosen = (clips[i + 1] ?? clips[i - 1])?.id ?? null;
			await refreshAll();
		} catch (e) {
			problem = `Not dropped. ${e instanceof Error ? e.message : e}`;
		}
		asking = dropping = false;
	}
	function pick(id: string) {
		chosen = id;
		asking = false;
	}
</script>

<svelte:head><title>{act.name}: listen deeper</title></svelte:head>

<main class="page">
	<header class="row top">
		<a class="button plain" href={data.from} aria-label="Back">‹</a>
		<h1 class="grow">{act.name}</h1>
		<Armadillo />
	</header>

	{#if now}
		<section aria-label="Clips">
			<Player act={act.id} videos={act.videos} name={act.name} deep bind:chosen />
			<ol class="clips">
				{#each clips as c (c.id)}
					<li>
						<button class="clip" aria-current={c.id === now.id} onclick={() => pick(c.id)}>
							<span class="muted small kind">{c.label}</span>
							<span class="grow cut">{c.title ?? c.label}</span>
							{#if c.seconds}<span class="muted small">{length(c.seconds)}</span>{/if}
						</button>
					</li>
				{/each}
			</ol>
			{#if data.canWrite}
				{#if asking}
					<div class="row ask" role="group" aria-label="Drop this clip">
						<span class="grow small">Drop “{now.title ?? now.label}” for good, for everyone?</span>
						<button onclick={drop} disabled={dropping}>Drop it</button>
						<button onclick={() => (asking = false)}>Keep</button>
					</div>
				{:else}
					<button class="plain small wrong" onclick={() => (asking = true)}>This clip isn't {act.name}</button>
				{/if}
			{/if}
		</section>
	{:else}
		<p class="muted">No clips of {act.name} yet.</p>
	{/if}

	<Press act={act.id} full />

	{#if links.length}
		<section>
			<h2>Elsewhere</h2>
			<div class="chips">
				{#each links as l (l.site)}<a class="chip" href={l.url} target="_blank" rel="noopener noreferrer">{SITES[l.site]}</a>{/each}
			</div>
		</section>
	{/if}

	{#each near as g (g.title)}
		<section>
			<h2>{g.title}</h2>
			<ul>
				{#each g.items as it (it.id)}<li><a class="row near" href="/act/{it.id}?from={encodeURIComponent(data.from)}"><ItemRow item={it} /></a></li>{/each}
			</ul>
		</section>
	{/each}
</main>

<footer>
	<div class="inner">
		{#if problem}<p class="skip small" role="alert">{problem}</p>{/if}
		{#if look}<Opinions {look} />{/if}
		<!-- Above the bar, as on the card: the lowest row can end up under an installed app's navigation bar. -->
		<div class="stars" role="group" aria-label="Stars" title={rating ? undefined : 'Choose must, maybe or skip first'}>
			{#each [1, 2, 3, 4, 5] as n (n)}
				<button class="plain" aria-label="{n} {n === 1 ? 'star' : 'stars'}" aria-pressed={rating?.stars === n} disabled={!rating} onclick={() => rate({ stars: rating?.stars === n ? null : n })}><Star full={n <= (rating?.stars ?? 0)} /></button>
			{/each}
		</div>
		<div class="bar" role="group" aria-label="Rating">
			{#each TRIAGES as t (t.triage)}
				<button class={['rate', t.triage]} aria-pressed={rating?.triage === t.triage} onclick={() => rate({ triage: t.triage })}>{t.label}</button>
			{/each}
		</div>
	</div>
</footer>

<style>
	main.page { padding-bottom: calc(12rem + env(safe-area-inset-bottom)); }
	h1 { overflow-wrap: anywhere; }
	h2 { margin-bottom: 0.4rem; }
	.clips { margin-top: 0.5rem; }
	.clip { width: 100%; justify-content: flex-start; text-align: left; background: none; border-color: transparent; padding: 0.3rem 0.5rem; gap: 0.6rem; }
	.clip[aria-current='true'] { background: var(--bg2); border-color: var(--accent); }
	.kind { flex: none; width: 4.8rem; }
	.wrong { color: var(--muted); padding: 0 0.5rem; }
	.ask { flex-wrap: wrap; padding: 0.3rem 0.5rem; }
	.near { color: inherit; text-decoration: none; min-height: var(--tap); padding: 0.2rem 0; }
	footer { position: fixed; inset: auto 0 0; border-top: 1px solid var(--line); background: var(--bg); padding: 0.5rem max(0.6rem, env(safe-area-inset-right)) calc(0.5rem + env(safe-area-inset-bottom)) max(0.6rem, env(safe-area-inset-left)); }
	.inner { max-width: 760px; margin: 0 auto; display: grid; gap: 0.3rem; }
	.bar { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 0.4rem; }
	.bar button { min-height: 54px; font-weight: 600; }
	.rate.must { --c: var(--must); }
	.rate.maybe { --c: var(--maybe); }
	.rate.skip { --c: var(--skip); }
	.rate { color: var(--c); }
	.rate[aria-pressed='true'] { background: var(--c); border-color: var(--c); color: var(--bg); }
	.stars { display: flex; justify-content: center; }
	.stars button { font-size: 1.6rem; color: var(--star); }
</style>
