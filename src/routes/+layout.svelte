<script lang="ts">
	import '../app.css';
	import UpdateBar from '#lib/components/UpdateBar.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head><title>SXSW</title></svelte:head>

{@render children()}

<UpdateBar />
