<script lang="ts">
	// Who plays a showcase, with the person's ratings, and lists to hear the rest of it.
	import { goto } from '$app/navigation';
	import { call } from '#lib/client.js';
	import { day, join, words } from '#lib/show.js';
	import Armadillo from '#lib/components/Armadillo.svelte';
	import ItemRow from '#lib/components/ItemRow.svelte';
	import Track from '#lib/components/Track.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const s = $derived(data.showcase);
	const rest = $derived(s.acts.filter((a) => a.item && !a.item.rating?.triage).length);
	// On a bill with a must, the others are worth a second listen.
	const again = $derived(s.standing.musts ? s.acts.filter((a) => a.item?.rating?.triage && a.item.rating.triage !== 'must').length : 0);
	const from = $derived(`?from=${encodeURIComponent(data.from)}`);

	let busy = $state(false);
	let error = $state('');
	async function list(what: 'rest' | 'again') {
		if (busy) return;
		busy = true;
		error = '';
		try {
			const { id } = await call<{ id: number }>('POST', `/me/showcases/${s.id}/list`, { what });
			await goto(`/l/${id}/1`);
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		}
		busy = false;
	}
</script>

<svelte:head><title>{s.name}</title></svelte:head>

<main class="page" aria-busy={busy}>
	<header class="row top">
		<a class="button plain" href={data.from} aria-label="Back">‹</a>
		<h1 class="grow">{s.name}</h1>
		<Armadillo />
	</header>

	<div class="facts">
		<p>{join(s.date ? day(s.date) : 'No date yet', s.start_time && (s.end_time ? `${s.start_time}–${s.end_time}` : s.start_time), s.venue)}</p>
		{#if s.host || s.address}<p class="muted small">{join(s.host, s.address)}</p>{/if}
		<p class="muted small">{s.official ? 'Official showcase' : 'Not an official SXSW showcase'}{#if s.url?.startsWith('https://')}{' · '}<a href={s.url} target="_blank" rel="noopener noreferrer">Its page</a>{/if}</p>
		<div class="row small">
			{#if s.standing.score !== null}<Track value={s.standing.score} /><span>{words(s.standing.score)}</span>{/if}
			<span class="muted">{s.standing.counted} of {s.standing.acts} rated</span>
		</div>
	</div>

	{#if error}<p class="skip" role="alert">{error}</p>{/if}
	{#if rest || again}
		<div class="row lists">
			{#if rest}<button class="primary grow" disabled={busy} onclick={() => list('rest')}>Hear the rest <span class="small">({rest})</span></button>{/if}
			{#if again}<button class="grow" disabled={busy} onclick={() => list('again')}>Listen again <span class="small">({again})</span></button>{/if}
		</div>
		{#if again}<p class="muted small">Listen again: what you didn't give a must, since you may be there anyway.</p>{/if}
	{/if}

	<ol aria-label="Acts">
		{#each s.acts as a, i (i)}
			<li class="row">
				{#if a.set_time}<span class="muted small time">{a.set_time}</span>{/if}
				{#if a.item}
					<a class="row grow" href="/showcases/{s.id}/{a.item.id}{from}"><ItemRow item={a.item} /></a>
				{:else}
					<span class="grow guest"><strong>{a.name}</strong> <span class="muted small">Not in SXSW's lineup</span></span>
				{/if}
			</li>
		{/each}
	</ol>
</main>

<style>
	.facts { display: grid; gap: 0.3rem; }
	.lists { flex-wrap: wrap; }
	li { border-bottom: 1px solid var(--line); padding: 0.45rem 0; }
	li a { color: inherit; text-decoration: none; min-height: var(--tap); }
	.time { width: 2.8rem; font-variant-numeric: tabular-nums; }
	.guest { display: grid; min-height: var(--tap); align-content: center; }
</style>
