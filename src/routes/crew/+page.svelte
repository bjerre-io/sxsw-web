<script lang="ts">
	import Armadillo from '#lib/components/Armadillo.svelte';
	// The people somebody rates together with: make a crew, invite, leave.
	import { refreshAll } from '$app/navigation';
	import { untrack } from 'svelte';
	import { call } from '#lib/client.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const crew = $derived(data.crew);

	let name = $state('');
	let as = $state(untrack(() => data.user?.name.split(' ')[0] ?? ''));
	let busy = $state(false);
	let error = $state('');
	let link = $state(''); // shown once: the server keeps only a hash of it
	let copied = $state(false);
	let leaving = $state(false);

	async function run(what: () => Promise<unknown>) {
		if (busy) return;
		busy = true;
		error = '';
		try {
			await what();
			await refreshAll();
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		} finally {
			busy = false;
		}
	}
	const make = (e: SubmitEvent) => (e.preventDefault(), run(() => call('POST', '/me/crew', { name, as })));
	const invite = () =>
		run(async () => {
			const { token } = await call<{ token: string }>('POST', '/me/crew/invites');
			link = `${location.origin}/join#${token}`;
			copied = false;
		});
	const withdraw = () => run(async () => (await call('DELETE', '/me/crew/invites'), (link = '')));
	const leave = () => run(async () => (await call('DELETE', '/me/crew'), (link = ''), (leaving = false)));
	async function send() {
		if (navigator.share) {
			await navigator.share({ title: 'SXSW together', text: `Join ${crew?.name} to rate SXSW together`, url: link }).catch(() => {});
			return;
		}
		await copy();
	}
	async function copy() {
		try {
			await navigator.clipboard.writeText(link);
			copied = true;
		} catch {
			error = 'Copying is not allowed here: select the link and copy it.';
		}
	}
</script>

<svelte:head><title>{crew?.name ?? 'Rate together'}</title></svelte:head>

<main class="page" aria-busy={busy}>
	<div class="row top">
		<a class="button plain" href="/" aria-label="Home">‹</a>
		<h1 class="grow">{crew?.name ?? 'Rate together'}</h1>
		<Armadillo />
	</div>
	{#if error}<p class="skip" role="alert">{error}</p>{/if}

	{#if crew}
		<ul aria-label="Members">
			{#each crew.members as m, i (i)}<li><strong>{m.name}</strong>{#if m.you}<span class="muted">{" · you"}</span>{/if}</li>{/each}
		</ul>
		{#if crew.members.length > 1}<a class="button primary" href="/together">What you think together</a>{/if}
		<p class="muted small">You each rate on your own. How the others rated something shows once you have rated it too. Notes stay yours unless you share them.</p>

		<section aria-label="Invite">
			<h2>Invite someone</h2>
			{#if link}
				<input readonly value={link} aria-label="Join link" onfocus={(e) => e.currentTarget.select()} />
				<div class="row"><button class="primary" onclick={send}>Send</button><button onclick={copy}>{copied ? 'Copied' : 'Copy'}</button></div>
				<p class="muted small">Works once, within 7 days, for whoever opens it. It isn't shown again.</p>
			{:else}
				<div><button class={{ primary: crew.members.length === 1 }} disabled={busy} onclick={invite}>Make a join link</button></div>
				<p class="muted small">They need their own account for this app.</p>
			{/if}
			{#if crew.invites}
				<div class="row"><span class="grow small">{crew.invites} unused {crew.invites === 1 ? 'link' : 'links'}</span><button onclick={withdraw}>Withdraw</button></div>
			{/if}
		</section>

		{#if leaving}
			<div class="note" role="group" aria-label="Leave the crew?">
				<p><strong>Leave {crew.name}?</strong> <span class="small muted">You stop seeing each other's ratings and lists at once. Your own ratings and lists stay.{crew.members.length === 1 ? ' You are the last one, so what you settled is gone.' : ''}</span></p>
				<div class="row"><button class="grow" onclick={() => (leaving = false)}>Stay</button><button class="grow skip" onclick={leave}>Leave</button></div>
			</div>
		{:else}
			<div><button class="skip" onclick={() => (leaving = true)}>Leave…</button></div>
		{/if}
	{:else}
		<p>Make a crew and invite someone with a link. You each rate on your own, then see where you agree and settle the rest.</p>
		<form onsubmit={make}>
			<label>Name of the crew <input bind:value={name} required maxlength="100" placeholder="Us" autocomplete="off" /></label>
			<label>What the others call you <input bind:value={as} required maxlength="60" autocomplete="off" /></label>
			<button class="primary" disabled={busy}>Make the crew</button>
		</form>
		<p class="muted small">Got a join link? Just open it.</p>
	{/if}
</main>

<style>
	section, form { display: grid; gap: 0.7rem; grid-template-columns: minmax(0, 1fr); }
	label { display: grid; gap: 0.3rem; }
	li { padding: 0.5rem 0; border-bottom: 1px solid var(--line); }
	.note { padding: 0.7rem 0.8rem; background: var(--bg2); border: 1px solid var(--line); border-radius: var(--radius); display: grid; gap: 0.6rem; }
</style>
