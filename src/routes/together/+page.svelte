<script lang="ts">
	// What the crew rated, by how far it agrees; settling what it doesn't; and the plan
	// that comes out of it.
	import { goto, refreshAll } from '$app/navigation';
	import { call } from '#lib/client.js';
	import { MODES, modeOf, TRIAGES, type Look, type Shared, type Triage } from '#lib/types.js';
	import ItemRow from '#lib/components/ItemRow.svelte';
	import Opinions from '#lib/components/Opinions.svelte';
	import Star from '#lib/components/Star.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const mode = $derived(modeOf(data.mode));
	const GROUPS: { group: Look['group']; label: string; what: string }[] = [
		{ group: 'agreed', label: 'Agreed', what: 'You all say the same, or have settled it.' },
		{ group: 'close', label: 'Close', what: 'One step apart.' },
		{ group: 'split', label: 'Split', what: 'A must for one, a skip for another.' },
		{ group: 'waiting', label: 'Waiting', what: 'Somebody has not rated it yet.' }
	];
	const groups = $derived(GROUPS.map((g) => ({ ...g, items: data.items.filter((x) => x.group === g.group) })).filter((g) => g.items.length));
	const plan = $derived(
		TRIAGES.filter((t) => t.triage !== 'skip')
			.map((t) => ({ ...t, items: data.items.filter((x) => x.result === t.triage) }))
			.filter((g) => g.items.length)
	);
	const waiting = $derived(data.items.filter((x) => x.for_you).length);
	const link = (o: { mode?: string; year?: number | string; plan?: boolean }) =>
		`/together?mode=${o.mode ?? data.mode}&year=${o.year ?? data.year}${(o.plan ?? data.plan) ? '&view=plan' : ''}`;
	const card = (it: Shared) => `/together/${data.mode}/${it.id}?year=${data.year}${data.plan ? '&view=plan' : ''}`;

	let busy = $state(false);
	let error = $state('');
	let settling: number | null = $state(null);
	let note = $state('');
	async function run(what: () => Promise<unknown>) {
		if (busy) return;
		busy = true;
		error = '';
		try {
			await what();
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
			await refreshAll().catch(() => {});
		} finally {
			busy = false;
		}
	}
	const path = (id: number) => `/me/crew/decisions/${mode.kind}/${id}`;
	const settle = (it: Shared, triage: Triage) =>
		run(async () => {
			await call('PUT', path(it.id), { triage, note: note.trim() || null });
			settling = null;
			await refreshAll();
		});
	const takeBack = (it: Shared) =>
		run(async () => {
			await call('DELETE', path(it.id));
			settling = null;
			await refreshAll();
		});
	const rateWaiting = () =>
		run(async () => {
			const { id } = await call<{ id: number }>('POST', '/me/together/waiting', { year: data.year, mode: data.mode });
			await goto(`/l/${id}/1`);
		});
	/** An average in words: where it is between skip (0) and must (2). */
	const words = (a: number) => (a === 2 ? 'must' : a === 1 ? 'maybe' : a === 0 ? 'skip' : a > 1 ? 'between maybe and must' : 'between skip and maybe');
</script>

<svelte:head><title>Together</title></svelte:head>

{#snippet row(it: Shared)}
	<li>
		<a class="row open" href={card(it)}><ItemRow item={it} /></a>
		<Opinions look={it} />
		{#if it.average !== null}
			<div class="row small">
				<span class="track" role="img" aria-label="Average: {words(it.average)}"><span style:left="{it.average * 50}%"></span></span>
				<span class="muted">{words(it.average)}{#if it.stars !== null}{' · '}<Star n={it.stars.toFixed(1)} />{/if}</span>
			</div>
		{/if}
		{#if it.decision || it.group === 'close' || it.group === 'split'}
			{#if settling === it.id}
				<div class="settle" role="group" aria-label="Settle {it.name}">
					<input bind:value={note} maxlength="2000" placeholder="Why (optional)" aria-label="Why" autocomplete="off" />
					<div class="row">
						{#each TRIAGES as t (t.triage)}<button class={['grow', t.triage]} disabled={busy} onclick={() => settle(it, t.triage)}>{t.label}</button>{/each}
					</div>
					<div class="row">
						{#if it.decision}<button class="grow" disabled={busy} onclick={() => takeBack(it)}>Take it back</button>{/if}
						<button class="grow" onclick={() => (settling = null)}>Cancel</button>
					</div>
				</div>
			{:else}
				<div><button aria-label="{it.decision ? 'Change what is settled for' : 'Settle'} {it.name}" onclick={() => ((settling = it.id), (note = it.decision?.note ?? ''))}>{it.decision ? 'Change' : 'Settle'}</button></div>
			{/if}
		{/if}
	</li>
{/snippet}

<main class="page" aria-busy={busy}>
	<div class="row top">
		<a class="button plain" href="/" aria-label="Home">‹</a>
		<h1 class="grow">Together</h1>
		<a class="button" href="/crew">{data.crew.name}</a>
	</div>

	<div class="row">
		<nav class="tabs grow" aria-label="Mode">
			{#each MODES as m (m.mode)}<a href={link({ mode: m.mode })} aria-current={m.mode === data.mode ? 'true' : undefined} data-sveltekit-replacestate>{m.label}</a>{/each}
		</nav>
		<select aria-label="Year" value={String(data.year)} onchange={(e) => goto(link({ year: e.currentTarget.value }), { replace: true })}>
			{#each data.years as y (y)}<option value={String(y)}>{y}</option>{/each}
		</select>
	</div>
	<nav class="tabs" aria-label="View">
		<a href={link({ plan: false })} aria-current={data.plan ? undefined : 'true'} data-sveltekit-replacestate>What we think</a>
		<a href={link({ plan: true })} aria-current={data.plan ? 'true' : undefined} data-sveltekit-replacestate>Our plan</a>
	</nav>

	{#if error}<p class="skip" role="alert">{error}</p>{/if}
	{#if data.crew.members.length === 1}
		<p>You are the only one here. <a href="/crew">Invite someone</a> to compare.</p>
	{/if}

	{#if data.plan}
		{#each plan as g (g.triage)}
			<section aria-label={g.label}>
				<h2 class={g.triage}>{g.label} <span class="muted small">{g.items.length}</span></h2>
				<ol>
					{#each g.items as it (it.id)}
						<li><a class="row open" href={card(it)}><ItemRow item={it} /></a>{#if it.decision}<p class="muted small">Settled{it.decision.note ? `: “${it.decision.note}”` : ''}{it.decision.changed ? ' · rating changed since' : ''}</p>{/if}</li>
					{/each}
				</ol>
			</section>
		{:else}
			<p class="muted">Nothing yet: what you agree on or settle as must or maybe comes here.</p>
		{/each}
	{:else}
		{#if waiting}
			<button class="primary" disabled={busy} onclick={rateWaiting}>Rate the {waiting} waiting for you</button>
		{/if}
		{#each groups as g (g.group)}
			<section aria-label={g.label}>
				<h2>{g.label} <span class="muted small">{g.items.length}</span></h2>
				<p class="muted small">{g.what}</p>
				<ul>{#each g.items as it (it.id)}{@render row(it)}{/each}</ul>
			</section>
		{:else}
			<p class="muted">Nobody has rated any {mode.many} of {data.year} yet.</p>
		{/each}
	{/if}
</main>

<style>
	section { display: grid; gap: 0.4rem; grid-template-columns: minmax(0, 1fr); }
	section li { padding: 0.7rem 0; border-bottom: 1px solid var(--line); display: grid; gap: 0.45rem; grid-template-columns: minmax(0, 1fr); }
	.open { color: inherit; text-decoration: none; min-height: var(--tap); }
	.tabs { display: flex; border: 1px solid var(--line); border-radius: var(--radius); overflow: hidden; }
	.tabs a { flex: 1; min-height: var(--tap); display: grid; place-items: center; color: inherit; text-decoration: none; }
	.tabs a[aria-current='true'] { background: var(--action); color: var(--on-action); font-weight: 600; }
	.track { position: relative; width: 110px; height: 6px; margin: 0 6px; border-radius: 3px; background: linear-gradient(to right, var(--skip), var(--maybe), var(--must)); }
	.track span { position: absolute; top: -4px; width: 14px; height: 14px; margin-left: -7px; border-radius: 50%; background: var(--fg); border: 2px solid var(--bg); }
	.settle { display: grid; gap: 0.5rem; }
	.settle button { font-weight: 600; }
</style>
