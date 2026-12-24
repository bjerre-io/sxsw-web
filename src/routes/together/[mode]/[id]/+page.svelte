<script lang="ts">
	import { page } from '$app/state';
	import Cards from '#lib/components/Cards.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const here = $derived(`mode=${data.list.mode}&year=${data.list.year}`);
	const plan = $derived(page.url.searchParams.get('view') === 'plan' ? '&view=plan' : '');
</script>

<Cards {data} back={{ href: `/together?${here}${plan}`, label: 'Back to together' }} address={(_, item) => `/together/${data.list.mode}/${item.id}?year=${data.list.year}${plan}`} />
