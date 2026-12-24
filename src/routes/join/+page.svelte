<script lang="ts">
	import Scene from '#lib/components/Scene.svelte';
	// A join link. Its token is after the #, so it is in no server's log; this page keeps
	// it in the tab while the person signs in, and takes it out of the address.
	import { goto } from '$app/navigation';
	import { onMount, untrack } from 'svelte';
	import { ApiError, call } from '#lib/client.js';
	import type { PageProps } from './$types';

	interface Invited {
		crew: string;
		from: string;
		members: string[];
	}
	let { data }: PageProps = $props();
	const KEY = 'join';
	let token = $state('');
	let ready = $state(false);
	let invited: Invited | null = $state(null);
	let as = $state(untrack(() => data.user?.name.split(' ')[0] ?? ''));
	let error = $state('');
	let busy = $state(false);

	const why = (e: unknown) =>
		e instanceof ApiError && e.status === 404 ? 'This link was used, has expired or was withdrawn. Ask for a new one.' : e instanceof Error ? e.message : String(e);

	onMount(async () => {
		const here = location.hash.slice(1);
		try {
			if (here) sessionStorage.setItem(KEY, here);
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
			}
		}
		ready = true;
	});

	async function join(e: SubmitEvent) {
		e.preventDefault();
		if (busy) return;
		busy = true;
		error = '';
		try {
			await call('POST', '/me/crew/join', { token, as });
			try {
				sessionStorage.removeItem(KEY);
			} catch {
				/* private mode */
			}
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
	{:else if !token}
		<p>This link is not complete. Open it again from the message it came in.</p>
	{:else if !data.user}
		<p>Somebody invited you to rate acts, films and speakers together. Sign in to see who.</p>
		<a class="button primary" href="/auth/login?next=/join" data-sveltekit-reload>Sign in</a>
	{:else if invited}
		<p><strong>{invited.from}</strong> invites you to <strong>{invited.crew}</strong>{invited.members.length > 1 ? `, with ${invited.members.filter((m) => m !== invited?.from).join(', ')}` : ''}.</p>
		<p>What you share: your must, maybe or skip and your stars, also those from before, and lists you choose to share. Your notes stay yours unless you share one. You see how somebody rated something once you have rated it too, and they the same.</p>
		<form onsubmit={join}>
			<label>What the others call you <input bind:value={as} required maxlength="60" autocomplete="off" /></label>
			<button class="primary" disabled={busy}>Join</button>
		</form>
	{/if}
	{#if ready && data.user}<p><a href="/">{invited ? 'Not now' : 'Home'}</a></p>{/if}
</main>

<style>
	.top { padding-bottom: 5px; }
	h1 { padding-top: 0.6rem; }
	form { display: grid; gap: 0.7rem; }
	label { display: grid; gap: 0.3rem; }
</style>
