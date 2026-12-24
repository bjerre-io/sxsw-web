<script lang="ts">
	// Who an act is, in a few sentences that each link to the page they come from. full: also
	// all the pages, by who publishes them. Nothing at all for an act without.
	import { join } from '#lib/show.js';
	import { pieces, research } from '#lib/research.js';
	import type { Research } from '#lib/types.js';

	let { act, full = false }: { act: number; full?: boolean } = $props();
	let found: Research | null = $state.raw(null);
	$effect(() => {
		const id = act;
		found = null;
		research(id).then((r) => {
			if (act === id) found = r;
		});
	});
	const text = $derived.by(() => pieces(found?.summary ?? null));
	const month = (date: string) => new Date(date).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
	const GROUPS = [
		{ key: 'national', title: 'Press' },
		{ key: 'local', title: 'Hometown press' },
		{ key: 'label', title: 'Label' },
		{ key: 'bio', title: 'Bio' }
	] as const;
	const groups = $derived(
		full && found ? GROUPS.map((g) => ({ ...g, pages: found!.pages[g.key].filter((p) => p.url.startsWith('https://')) })).filter((g) => g.pages.length) : []
	);
</script>

{#snippet summary()}
	<!-- No spaces between the pieces: they have their own. -->
	<p class="summary">{#each text as x, i (i)}{#if typeof x === 'string'}{x}{:else}<a href={x.url} target="_blank" rel="noopener noreferrer" aria-label="Source {x.n}: {x.outlet}" title={join(x.outlet, x.title)}>{x.n}</a>{/if}{/each}</p>
{/snippet}

{#if full}
	{#if text.length || groups.length}
		<section aria-label="Bio and press">
			<h2>Bio and press</h2>
			{#if text.length}{@render summary()}{/if}
			{#each groups as g (g.key)}
				<h3 class="muted small">{g.title}</h3>
				<ul aria-label={g.title}>
					{#each g.pages as p (p.doc_id)}
						<li>
							<a class="page" href={p.url} target="_blank" rel="noopener noreferrer">
								<strong>{p.outlet}</strong>{#if p.title}<span class="title">{p.title}</span>{/if}
								<span class="muted small">{join(p.kind.replace('label_pr', 'label page').replace('_', ' '), p.rating, p.published && month(p.published), p.match === 'probable' ? 'probably this act' : null)}</span>
							</a>
						</li>
					{/each}
				</ul>
			{/each}
		</section>
	{/if}
{:else if text.length}
	<section aria-label="About the act">
		{@render summary()}
	</section>
{/if}

<style>
	.summary { line-height: 1.5; overflow-wrap: anywhere; }
	.summary a { font-size: 0.72em; vertical-align: super; line-height: 1; padding: 0.35em 0.45em; margin: 0 0.1em; border-radius: 6px; background: var(--bg2); text-decoration: none; }
	h2 { margin-bottom: 0.4rem; }
	h3 { margin: 0.8rem 0 0.1rem; font-weight: 600; }
	.page { display: grid; gap: 0.1rem; padding: 0.45rem 0; color: inherit; text-decoration: none; border-bottom: 1px solid var(--line); }
	.title { overflow-wrap: anywhere; }
</style>
