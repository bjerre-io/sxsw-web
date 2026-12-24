<script lang="ts">
	import Deeper from '#lib/components/Deeper.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

{#key data.card.id}<Deeper {data} />{/key}
