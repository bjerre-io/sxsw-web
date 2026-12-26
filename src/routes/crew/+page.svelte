<script lang="ts">
	// The people somebody rates together with: make a crew or join one, listen together,
	// invite, leave.
	import { goto, refreshAll } from '$app/navigation';
	import { onMount, untrack } from 'svelte';
	import { call } from '#lib/client.js';
	import { Together } from '#lib/together.svelte.js';
	import type { FullList, List, OpenInvite } from '#lib/types.js';
	import Activity from '#lib/components/Activity.svelte';
	import Armadillo from '#lib/components/Armadillo.svelte';
	import Invitations from '#lib/components/Invitations.svelte';
	import NowPlaying from '#lib/components/NowPlaying.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const crew = $derived(data.crew);
	const several = $derived(!!crew && crew.members.length > 1);
	const together = new Together(() => 15000);
	onMount(() => (several ? together.watch() : undefined));

	let name = $state('');
	let as = $state(untrack(() => data.user?.name.split(' ')[0] ?? ''));
	let busy = $state(false);
	let error = $state('');
	let link = $state(''); // shown once: the server keeps only a hash of it
	let copied = $state(false);
	let email = $state('');
	let invited = $state(''); // the address just invited
	let leaving = $state(false);
	let pasted = $state('');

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
	/** Starts a session with a list, at the act the person was on, and opens its card. */
	const listen = (l: List) =>
		run(async () => {
			const list = await call<FullList>('GET', `/me/lists/${l.id}`);
			const n = Math.min(list.index ?? 1, list.items.length);
			if (!n) throw new Error('There is nothing on this list.');
			await together.lead({ year: list.year, mode: list.mode, id: list.items[n - 1].id }, list.items.map((x) => x.id), true);
			await goto(`/l/${l.id}/${n}`);
		});
	/** A link opens in the browser, not in the installed app: there it can be pasted. */
	function join(e: SubmitEvent) {
		e.preventDefault();
		const token = /(?:^|#)([\w-]{43})$/.exec(pasted.trim())?.[1];
		if (token) goto('/join#' + token);
		else error = 'That is not a join link. It ends in # and a long code.';
	}
	const invite = () =>
		run(async () => {
			const { token } = await call<{ token: string }>('POST', '/me/crew/invites');
			link = `${location.origin}/join#${token}`;
			copied = false;
		});
	const inviteAddress = (e: SubmitEvent) => {
		e.preventDefault();
		invited = '';
		return run(async () => {
			const made = await call<OpenInvite>('POST', '/me/crew/invites', { email });
			invited = made.email ?? '';
			email = '';
		});
	};
	const withdraw = (i: OpenInvite) =>
		run(async () => {
			await call('DELETE', `/me/crew/invites/${i.id}`);
			if (i.email === null) link = ''; // it may have been this one
			else if (i.email === invited) invited = '';
		});
	const until = (i: OpenInvite) => new Date(i.expires).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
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
	<Invitations invites={data.invites} />

	{#if crew}
		<ul aria-label="Members">
			{#each crew.members as m, i (i)}<li><strong>{m.name}</strong>{#if m.you}<span class="muted">{" · you"}</span>{/if}</li>{/each}
		</ul>
		{#if several}
			<a class="button" href="/together">What you think together</a>
			<section aria-label="Listen together">
				<h2>Listen together</h2>
				{#if together.session}
					<NowPlaying {together} />
				{:else}
					<p class="muted small">In one room: your phone or the TV plays, the others' phones follow, and each of you rates. Start with one of your lists:</p>
					{#if data.lists.length}
						<ul aria-label="Start with">
							{#each data.lists as l (l.id)}
								<li><button class="start" disabled={busy} onclick={() => listen(l)}><Activity name={l.mode} size={32} /><span class="grow"><strong>{l.name}</strong> <span class="muted small">{l.index ?? 1} of {l.count}</span></span><span aria-hidden="true">›</span></button></li>
							{/each}
						</ul>
					{:else}
						<a class="button" href="/explore">Make a list first</a>
					{/if}
				{/if}
			</section>
		{/if}
		<p class="muted small">You each rate on your own. How the others rated something shows once you have rated it too. Notes stay yours unless you share them.</p>

		<section aria-label="Invite">
			<h2>Invite someone</h2>
			<form class="row" onsubmit={inviteAddress}>
				<input class="grow" type="email" bind:value={email} required maxlength="254" aria-label="Their mail address" placeholder="name@example.com" autocomplete="off" />
				<button disabled={busy}>Invite</button>
			</form>
			{#if invited}
				<p role="status" class="small wrap"><strong>{invited}</strong> is asked when they open this app. No mail goes out, so tell them.</p>
			{:else}
				<p class="muted small">They are asked when they sign in here. They need an account for this app, with this address.</p>
			{/if}
			{#if link}
				<input readonly value={link} aria-label="Join link" onfocus={(e) => e.currentTarget.select()} />
				<div class="row"><button class="primary" onclick={send}>Send</button><button onclick={copy}>{copied ? 'Copied' : 'Copy'}</button></div>
				<p class="muted small">Works once, within 7 days, for whoever opens it. It isn't shown again.</p>
			{:else}
				<div><button disabled={busy} onclick={invite}>Make a join link</button></div>
				<p class="muted small">Or send a link, for whoever opens it with an account for this app.</p>
			{/if}
			{#if data.open.length}
				<ul aria-label="Open invites">
					{#each data.open as i (i.id)}
						<li class="row"><span class="grow small wrap">{i.email ?? 'Join link'} <span class="muted">until {until(i)}</span></span><button disabled={busy} aria-label="Withdraw {i.email ?? 'join link'}" onclick={() => withdraw(i)}>Withdraw</button></li>
					{/each}
				</ul>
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
		<section aria-label="Join a crew">
			<h2>Join one</h2>
			<p class="muted small">Got a join link? Open it, or paste it here.</p>
			<form class="row" onsubmit={join}>
				<input class="grow" bind:value={pasted} required aria-label="Join link" placeholder="https://…/join#…" autocomplete="off" autocapitalize="off" spellcheck="false" />
				<button>Join</button>
			</form>
		</section>
	{/if}
</main>

<style>
	section, form:not(.row) { display: grid; gap: 0.7rem; grid-template-columns: minmax(0, 1fr); }
	label { display: grid; gap: 0.3rem; }
	li { padding: 0.5rem 0; border-bottom: 1px solid var(--line); }
	.wrap { overflow-wrap: anywhere; min-width: 0; }
	.start { width: 100%; padding: 0.4rem 0; background: none; border: 0; text-align: left; justify-content: start; gap: 0.7rem; }
	.note { padding: 0.7rem 0.8rem; background: var(--bg2); border: 1px solid var(--line); border-radius: var(--radius); display: grid; gap: 0.6rem; }
</style>
