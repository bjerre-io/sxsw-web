<script lang="ts">
	import Cards from '#lib/components/Cards.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<Cards {data} back={{ href: `/picks?${data.query}`, label: 'Back to musts and maybes' }} address={(_, item) => `/picks/${data.list.mode}/${item.id}?${data.query}`} />
