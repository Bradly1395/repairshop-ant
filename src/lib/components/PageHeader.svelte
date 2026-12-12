<script lang="ts">
	import type { Snippet } from 'svelte';
	let {
		title,
		subtitle,
		actions
	}: { title: string; subtitle?: string; actions?: Snippet } = $props();
</script>

<header class="page-head">
	<div>
		<h1>{title}</h1>
		{#if subtitle}<div class="muted small">{subtitle}</div>{/if}
	</div>
	<div class="spacer"></div>
	{#if actions}<div class="row">{@render actions()}</div>{/if}
</header>

<style>
	.page-head {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 14px 20px;
		background: var(--surface);
		border-bottom: 1px solid var(--border);
	}
</style>
