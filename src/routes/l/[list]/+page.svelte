<script lang="ts">
	// A list's preview: its items in order, to re-arrange, take out and filter by rating.
	import { goto, refreshAll } from '$app/navigation';
	import { page } from '$app/state';
	import { untrack } from 'svelte';
	import { call } from '#lib/client.js';
	import { moveBefore, moveShown, putBack } from '#lib/order.js';
	import { modeOf, TRIAGES, type Item } from '#lib/types.js';
	import Icon from '#lib/components/Icon.svelte';
	import ItemRow from '#lib/components/ItemRow.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const list = $derived(data.list);
	// What the page shows; replaced by the server's answer on every load.
	let items = $derived(list.items);
	let name = $derived(list.name);
	const mode = $derived(modeOf(list.mode));

	const SHOWS = ['all', 'unrated', 'must', 'maybe', 'skip'] as const;
	type Show = (typeof SHOWS)[number];
	const LABEL: Record<Show, string> = { all: 'All', unrated: 'Unrated', must: 'Must', maybe: 'Maybe', skip: 'Skip' };
	const show = $derived(SHOWS.find((s) => s === page.url.searchParams.get('show')) ?? 'all');
	const fits = (it: Item, s: Show) => s === 'all' || (s === 'unrated' ? !it.rating : it.rating?.triage === s);
	const shown = $derived(items.filter((it) => fits(it, show)));
	const at = $derived(items.findIndex((it) => it.id === list.position));

	let error = $state('');
	let undo: { name: string; id: number; items: Item[] } | null = $state(null);
	let opened: number | null = $state(null); // the row whose actions show

	// Changes go to the server one after the other. When one fails, the page goes back
	// to what the server has.
	let queue: Promise<unknown> = Promise.resolve();
	let saving = $state(0);
	type Change = Record<string, unknown>;
	/** A change that depends on what the list is by then is worked out when its turn comes. */
	function save(change: Change | (() => Change), reload = false) {
		error = '';
		const id = list.id;
		saving++;
		queue = queue.then(async () => {
			try {
				await call('PATCH', `/me/lists/${id}`, typeof change === 'function' ? change() : change);
				if (reload) await refreshAll();
			} catch (e) {
				const why = e instanceof Error ? e.message : String(e);
				undo = null;
				await refreshAll().catch(() => {});
				error = `Not saved: ${why}`;
			} finally {
				saving--;
			}
		});
	}

	const ids = (l: Item[]) => l.map((x) => x.id);
	function reorder(order: number[]) {
		if (order.every((x, i) => x === items[i]?.id)) return;
		const by = new Map(items.map((x) => [x.id, x]));
		items = order.map((x) => by.get(x)!);
		undo = null;
		save({ order });
	}
	const toTop = (id: number) => (reorder(moveBefore(ids(items), id, items[0].id)), (opened = null));
	function remove(it: Item) {
		undo = { name: it.name, id: it.id, items };
		items = items.filter((x) => x.id !== it.id);
		opened = null;
		save({ remove: [it.id] });
	}
	function restore() {
		if (!undo) return;
		const { id, items: was } = undo;
		undo = null;
		const back = () => {
			const by = new Map([...was, ...items].map((x) => [x.id, x]));
			const order = putBack(ids(items), ids(was), id);
			items = order.map((x) => by.get(x)!);
			return order;
		};
		back();
		save(() => ({ add: [id], order: back() }));
	}
	function step(id: number, by: 1 | -1) {
		const i = shown.findIndex((x) => x.id === id);
		if (by < 0 ? i > 0 : i < shown.length - 1) {
			const before = by < 0 ? shown[i - 1].id : (shown[i + 2]?.id ?? null);
			reorder(moveShown(ids(items), ids(shown), id, before));
		}
	}

	// Dragging by the handle, the same for finger and mouse (pointer events; the handle
	// has touch-action none, so a finger on it doesn't scroll).
	let drag: { id: number; before: number | null } | null = $state(null);
	let ul: HTMLUListElement | undefined = $state();
	let y = 0;
	let scroll: ReturnType<typeof setInterval> | undefined;
	function aim() {
		if (!drag || !ul) return;
		const under = [...ul.children].find((li) => {
			const r = li.getBoundingClientRect();
			return y < r.top + r.height / 2;
		}) as HTMLElement | undefined;
		drag.before = under ? Number(under.dataset.id) : null;
	}
	function down(e: PointerEvent, id: number) {
		if (e.button !== 0 || drag) return;
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		y = e.clientY;
		drag = { id, before: id };
		navigator.vibrate?.(10);
		scroll = setInterval(() => {
			const by = y < 80 ? -14 : y > innerHeight - 110 ? 14 : 0;
			if (by) (scrollBy(0, by), aim());
		}, 16);
	}
	function move(e: PointerEvent) {
		if (!drag) return;
		y = e.clientY;
		aim();
	}
	function drop(keep: boolean) {
		clearInterval(scroll);
		const d = drag;
		drag = null;
		if (d && keep) reorder(moveShown(ids(items), ids(shown), d.id, d.before));
	}
	$effect(() => () => clearInterval(scroll));

	let renaming = $state(false);
	let newName = $state('');
	function rename(e: SubmitEvent) {
		e.preventDefault();
		const n = newName.trim();
		renaming = false;
		if (!n || n === name) return;
		name = n;
		save({ name: n });
	}
	let deleting = $state(false);
	const what = $derived(list.mine ? 'Rename, share or delete' : 'Rename');
	async function deleteList() {
		error = '';
		await queue;
		try {
			await call('DELETE', `/me/lists/${list.id}`);
		} catch (e) {
			deleting = false;
			error = `Not deleted: ${e instanceof Error ? e.message : e}`;
			return;
		}
		await goto('/', { replace: true });
	}

	const share = (shared: boolean) => ((renaming = false), save({ shared }, true));

	const focus = (el: HTMLInputElement) => untrack(() => (el.focus(), el.select()));
</script>

<svelte:head><title>{name}</title></svelte:head>

<main class="page" aria-busy={saving > 0}>
	<div class="row top">
		<a class="button plain" href="/" aria-label="Home">‹</a>
		{#if renaming}
			<form class="row grow" onsubmit={rename}>
				<input class="grow" bind:value={newName} maxlength="200" aria-label="Name" {@attach focus} onkeydown={(e) => e.key === 'Escape' && (renaming = false)} />
				<button class="primary">Save</button>
			</form>
		{:else}
			<h1 class="grow">{name}</h1>
			<button class="plain" aria-label={what} title={what} onclick={() => ((newName = name), (deleting = false), (renaming = true))}><Icon name="note" /></button>
		{/if}
	</div>

	{#if list.shared && !renaming}
		<p class="muted small">{list.mine ? `Shared with ${data.crew?.name}` : `${list.by} shares this list with you`}: the same {mode.many} and order for everyone, your own place and ratings.</p>
	{/if}

	{#if renaming && list.mine}
		{#if deleting}
			<div class="note row" role="group" aria-label="Delete the list?">
				<span class="grow"><strong>Delete this list?</strong> <span class="small muted">{list.shared ? `It goes for ${data.crew?.name} too. ` : ''}Ratings stay.</span></span>
				<button onclick={() => (deleting = false)}>Keep</button>
				<button class="skip" onclick={deleteList}>Delete</button>
			</div>
		{:else}
			<div class="row tools">
				{#if data.crew}
					<button onclick={() => share(!list.shared)}>{list.shared ? 'Stop sharing' : `Share with ${data.crew.name}`}</button>
				{:else}
					<a class="button" href="/crew">Share…</a>
				{/if}
				<button class="skip" onclick={() => (deleting = true)}>Delete list…</button>
			</div>
		{/if}
	{/if}

	{#if list.new.length}
		<div class="note row">
			<span class="grow">
				<strong>{list.new.length} new {list.new.length === 1 ? 'match' : 'matches'}</strong>
				<span class="small muted">{list.new.slice(0, 3).map((x) => x.name).join(', ')}{list.new.length > 3 ? '…' : ''}</span>
			</span>
			<button onclick={() => save({ add: ids(list.new) }, true)}>Add</button>
		</div>
	{/if}

	<div class="chips" role="group" aria-label="Show">
		{#each SHOWS as s (s)}
			<a class="chip" href="/l/{list.id}{s === 'all' ? '' : `?show=${s}`}" aria-current={s === show ? 'true' : undefined} data-sveltekit-replacestate data-sveltekit-reset="false">{LABEL[s]} <span class="n">{items.filter((it) => fits(it, s)).length}</span></a>
		{/each}
	</div>

	{#if error}<p class="skip" role="alert">{error}</p>{/if}
	{#if undo}
		<div class="note row" role="status"><span class="grow">{undo.name} is out of the list</span><button onclick={restore}>Undo</button></div>
	{/if}

	{#if shown.length}
		<ul class={["items", drag && "dragging"]} bind:this={ul} aria-label="Items">
			{#each shown as it (it.id)}
				<li data-id={it.id} class={{ here: it.id === list.position, lifted: drag?.id === it.id, over: drag && drag.before === it.id && drag.id !== it.id }}>
					<div class="row">
						<a class="row grow open" href="/l/{list.id}/{items.indexOf(it) + 1}" aria-current={it.id === list.position ? 'true' : undefined}><ItemRow item={it} /></a>
						<button class="plain" aria-label="Actions for {it.name}" aria-expanded={opened === it.id} onclick={() => (opened = opened === it.id ? null : it.id)}><Icon name="more" /></button>
						<button
							class="plain handle"
							aria-label="Move {it.name}"
							title="Drag to move (or the arrow keys)"
							onpointerdown={(e) => down(e, it.id)}
							onpointermove={move}
							onpointerup={() => drop(true)}
							onpointercancel={() => drop(false)}
							oncontextmenu={(e) => e.preventDefault()}
							onkeydown={(e) => {
								if (e.key === 'ArrowUp' || e.key === 'ArrowDown') (e.preventDefault(), step(it.id, e.key === 'ArrowUp' ? -1 : 1));
							}}><Icon name="drag" /></button>
					</div>
					{#if opened === it.id}
						<div class="row actions">
							<button onclick={() => toTop(it.id)} disabled={items[0].id === it.id}>Move to top</button>
							<button onclick={() => remove(it)}>Remove</button>
						</div>
					{/if}
				</li>
			{/each}
		</ul>
		{#if drag && drag.before === null}<div class="end"></div>{/if}
	{:else}
		<p class="muted">{items.length ? `No ${mode.many} here with this rating.` : 'This list is empty.'}</p>
	{/if}
</main>

{#if items.length}
	<div class="go">
		<a class="button primary" href="/l/{list.id}/{Math.max(at, 0) + 1}">{at >= 0 ? `Continue at ${at + 1} of ${items.length}` : `Go through ${items.length} ${items.length === 1 ? mode.one : mode.many}`}</a>
	</div>
{/if}

<style>
	h1 { overflow-wrap: anywhere; }
	.tools { flex-wrap: wrap; }
	.note { padding: 0.5rem 0.8rem; background: var(--bg2); border: 1px solid var(--line); border-radius: var(--radius); }
	.note .grow { display: grid; }
	.items li { border-bottom: 1px solid var(--line); border-top: 3px solid transparent; }
	.items .row { gap: 0.1rem; }
	.open { gap: 0.6rem !important; min-height: 56px; color: inherit; text-decoration: none; }
	.here .open { color: var(--accent); }
	.lifted { opacity: 0.45; background: var(--bg2); }
	.over { border-top-color: var(--accent) !important; }
	.end { height: 3px; background: var(--accent); margin-top: -1.1rem; }
	.dragging { user-select: none; -webkit-user-select: none; }
	.handle { touch-action: none; cursor: grab; font-size: 1.3rem; color: var(--muted); user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
	.actions { gap: 0.5rem !important; padding-bottom: 0.6rem; }
	.actions button { flex: 1; }
	.go { position: fixed; inset: auto 0 0; padding: 0.6rem 0.9rem calc(0.6rem + env(safe-area-inset-bottom)); background: var(--bg); border-top: 1px solid var(--line); }
	.go a { display: flex; max-width: 730px; margin: 0 auto; }
</style>
