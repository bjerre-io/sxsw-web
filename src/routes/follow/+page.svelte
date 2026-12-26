<script lang="ts">
	// A follower's phone: the card of what plays in the room, changing with it. It makes no
	// sound, and it waits for somebody who is writing a note. While it plays on a TV this phone is
	// a remote of it too (changes/shared-remote.md).
	import { onMount, untrack } from 'svelte';
	import { call } from '#lib/client.js';
	import { remote } from '#lib/remote.svelte.js';
	import { isAt, Together } from '#lib/together.svelte.js';
	import { modeOf, type Artist, type Film, type Session, type Speaker } from '#lib/types.js';
	import Armadillo from '#lib/components/Armadillo.svelte';
	import Cards from '#lib/components/Cards.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	type Card = Artist | Film | Speaker;
	const page = (s: Session, card: Card) => ({
		key: `${s.mode} ${s.item.id}`,
		place: { year: s.year, mode: s.mode, id: s.item.id },
		data: { list: { name: 'Listen together', year: s.year, mode: s.mode, items: [s.item] }, index: 0, card, crew: data.crew }
	});

	const together = new Together(() => 2000, untrack(() => data.session));
	let now = $state.raw(untrack(() => (data.session && data.card ? page(data.session, data.card) : null)));
	let writing = $state(false);
	let problem = $state('');
	onMount(() => {
		const stop = together.watch();
		return () => (stop(), remote.leave());
	});

	const s = $derived(together.session);
	// What plays now, when that is not what is shown.
	const next = $derived(together.session && !(now && isAt(together.session, now.place)) ? together.session : null);
	let loading = '';
	async function go(s: Session) {
		const key = `${s.mode} ${s.item.id}`;
		if (loading === key) return;
		loading = key;
		try {
			const card = await call<Card>('GET', `/${modeOf(s.mode).path}/${s.item.id}`);
			if (loading !== key) return; // it went on meanwhile
			problem = '';
			writing = false;
			now = page(s, card);
		} catch (e) {
			problem = e instanceof Error ? e.message : String(e); // tried again at the next turn
			if (loading === key) together.soon();
		}
		if (loading === key) loading = '';
	}
	$effect(() => {
		if (next && !writing) go(next);
	});

	// --- On a TV: whoever goes on from this phone starts it there too, others only look. ---
	const tv = $derived(s?.tv?.id);
	const key = (s: Session) => `${s.mode} ${s.item.id}`;
	const playing = $derived(s ? key(s) : '');
	let own = '';
	$effect(() => {
		if (!tv) return remote.leave();
		untrack(() => remote.join(s!.tv!));
	});
	$effect(() => {
		if (!tv || !playing) return;
		if (playing !== own) (untrack(() => remote.started(s!.item.id)), (own = ''));
	});
	let stepping = $state(false);
	async function step(by: 1 | -1) {
		if (!now || stepping) return;
		if (next) return go(next); // first to where the others are
		stepping = true;
		problem = '';
		const from = now.place.id;
		try {
			await together.step(by > 0 ? 'next' : 'previous', from, (s) => (own = key(s)));
			if (next) await go(next);
		} catch (e) {
			problem = e instanceof Error ? e.message : String(e);
		}
		stepping = false;
	}
</script>

<svelte:head><title>{now?.data.list.items[0].name ?? 'Listen together'}</title></svelte:head>

{#snippet strip()}
	<div class="strip row small" role="status" aria-label="Listen together">
		{#if together.lost >= 3}
			<span class="grow skip">No connection. This may not be what plays now.</span>
		{:else if next && writing}
			<span class="grow cut">Now playing: <strong>{next.item.name}</strong></span>
			<button class="primary" onclick={() => go(next)}>Go on</button>
		{:else if problem}
			<span class="grow skip">{next ? `${next.item.name}: ` : ''}{problem}</span>
		{:else if s}
			<span class="grow">{s.you ? 'You lead, from another screen' : `Following ${s.leader}`} <span class="muted">· {s.rated} of {s.members} have rated</span>{#if together.here.length}<span class="cut here muted">Here: {together.here.join(', ')}</span>{/if}</span>
		{:else}
			<span class="grow">It has ended. If somebody starts again, it goes on here.</span>
			<a class="button" href="/">Home</a>
		{/if}
	</div>
{/snippet}

{#if now}
	{#each [now] as n (n.key)}
		<Cards data={n.data} back={{ href: '/', label: 'Stop following' }} address={() => '/follow'} follow={{ together, strip, step, stepping, behind: !!next }} bind:writing />
	{/each}
{:else}
	<main class="page">
		<header class="row top">
			<a class="button plain" href="/" aria-label="Home">‹</a>
			<h1 class="grow">Listen together</h1>
			<Armadillo />
		</header>
		{#if together.lost >= 3}<p class="skip" role="alert">No connection</p>{/if}
		<p>Nothing plays for {data.crew.name} right now. It shows here when somebody taps <strong>Listen together</strong> on a card.</p>
	</main>
{/if}

<style>
	.here { display: block; }
	.strip { border-left: 4px solid var(--accent); padding-left: 0.6rem; min-height: var(--tap); }
</style>
