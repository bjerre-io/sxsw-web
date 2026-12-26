<script lang="ts">
	// Crews that ask for the person, by the address they signed in with.
	import { refreshAll } from '$app/navigation';
	import { call } from '#lib/client.js';
	import type { ForMe } from '#lib/types.js';

	let { invites }: { invites: ForMe[] } = $props();
	let busy = $state(false);
	let error = $state('');

	async function decline(id: number) {
		if (busy) return;
		busy = true;
		error = '';
		try {
			await call('DELETE', `/me/invites/${id}`);
			await refreshAll();
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
			await refreshAll().catch(() => {}); // gone already: withdrawn, or answered on another device
		} finally {
			busy = false;
		}
	}
</script>

{#if invites.length}
	<section aria-label="Invitations" aria-busy={busy}>
		{#each invites as i (i.id)}
			<div class="note">
				<p><strong>{i.from}</strong> invites you to <strong>{i.crew}</strong></p>
				<div class="row"><a class="button primary grow" href="/join?invite={i.id}">See</a><button class="grow" disabled={busy} onclick={() => decline(i.id)}>No thanks</button></div>
			</div>
		{/each}
	</section>
{/if}
{#if error}<p class="skip" role="alert">{error}</p>{/if}

<style>
	section { display: grid; gap: 0.6rem; grid-template-columns: minmax(0, 1fr); }
	.note { padding: 0.7rem 0.8rem; background: var(--bg2); border: 1px solid var(--accent); border-radius: var(--radius); display: grid; gap: 0.6rem; }
	p { overflow-wrap: anywhere; }
</style>
