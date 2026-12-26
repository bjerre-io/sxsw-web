<script lang="ts">
	import Scene from '#lib/components/Scene.svelte';
	// An invite: a join link, or one for the address the person signed in with (without a
	// token; ?invite= says which). A link's token is after the #, so it is in no server's log; this page keeps
	// it in the tab while the person signs in, and takes it out of the address.
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount, untrack } from 'svelte';
	import { ApiError, call } from '#lib/client.js';
	import type { Crew, ForMe, Invited } from '#lib/types.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const KEY = 'join';
	let token = $state('');
	let ready = $state(false);
	let invited: Invited | null = $state(null);
	let id = $state(0); // of an invite for the address
	let already = $state(''); // the crew the person is in
	let as = $state(untrack(() => data.user?.name.split(' ')[0] ?? ''));
	let error = $state('');
	let busy = $state(false);

	const why = (e: unknown) =>
		e instanceof ApiError && e.status === 404 ? (id ? 'This invitation was withdrawn or has expired.' : 'This link was used, has expired or was withdrawn. Ask for a new one.') : e instanceof Error ? e.message : String(e);

	onMount(async () => {
		const here = location.hash.slice(1);
		try {
			if (here) sessionStorage.setItem(KEY, here);
			// An invitation by address is not about a link opened earlier in this tab.
			if (page.url.searchParams.has('invite')) sessionStorage.removeItem(KEY);
			token = here || (sessionStorage.getItem(KEY) ?? '');
		} catch {
			token = here; // private mode: works for who is signed in
		}
		if (here) history.replaceState(history.state, '', '/join');
		if (data.user && token) {
			try {
				invited = await call<Invited>('POST', '/me/crew/look', { token });
			} catch (e) {
				error = why(e);
				if (e instanceof ApiError && e.status === 404) forget();
			}
		} else if (data.user) {
			try {
				const [{ invites }, { crew }] = await Promise.all([call<{ invites: ForMe[] }>('GET', '/me/invites'), call<{ crew: Crew | null }>('GET', '/me/crew')]);
				const wanted = Number(page.url.searchParams.get('invite'));
				const mine = wanted ? invites.find((i) => i.id === wanted) : invites[0];
				if (mine) [invited, id, already] = [mine, mine.id, crew?.name ?? ''];
			} catch (e) {
				error = why(e);
			}
		}
		ready = true;
	});

	function forget() {
		try {
			sessionStorage.removeItem(KEY);
		} catch {
			/* private mode */
		}
	}

	async function join(e: SubmitEvent) {
		e.preventDefault();
		if (busy) return;
		busy = true;
		error = '';
		try {
			await (id ? call('POST', `/me/invites/${id}`, { as }) : call('POST', '/me/crew/join', { token, as }));
			forget();
			await goto('/crew', { replace: true });
		} catch (e) {
			error = why(e);
		} finally {
			busy = false;
		}
	}
</script>

<svelte:head><title>Join a crew</title></svelte:head>

<main class="page" aria-busy={!ready || busy}>
	<header class="top"><h1>Rate SXSW together</h1><Scene /></header>
	{#if error}<p class="skip" role="alert">{error}</p>{/if}
	{#if !ready}
		<p class="muted">One moment…</p>
	{:else if !data.user}
		<p>Somebody invited you to rate acts, films and speakers together. Sign in to see who.</p>
		<a class="button primary" href="/auth/login?next={encodeURIComponent(page.url.pathname + page.url.search)}" data-sveltekit-reload>Sign in</a>
	{:else if !token && !invited && !error}
		<p>There is no invitation for the address you signed in with. If you opened a join link, open it again from the message it came in, or ask for a new one.</p>
	{:else if invited}
		<p><strong>{invited.from}</strong> invites you to <strong>{invited.crew}</strong>{invited.members.length > 1 ? `, with ${invited.members.filter((m) => m !== invited?.from).join(', ')}` : ''}.</p>
		<p>What you share: your must, maybe or skip and your stars, also those from before, and lists you choose to share. Your notes stay yours unless you share one. You see how somebody rated something once you have rated it too, and they the same.</p>
		{#if already}
			<p>You are in <strong>{already}</strong>, and can be in one crew only. <a href="/crew">Leave it</a> to join this one.</p>
		{:else}
			<form onsubmit={join}>
				<label>What the others call you <input bind:value={as} required maxlength="60" autocomplete="off" /></label>
				<button class="primary" disabled={busy}>Join</button>
			</form>
		{/if}
	{/if}
	{#if ready && data.user}<p><a href="/">{invited ? 'Not now' : 'Home'}</a></p>{/if}
</main>

<style>
	.top { padding-bottom: 5px; }
	h1 { padding-top: 0.6rem; }
	form { display: grid; gap: 0.7rem; }
	label { display: grid; gap: 0.3rem; }
</style>
