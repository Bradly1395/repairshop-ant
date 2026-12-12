<script lang="ts">
	import type { Snippet } from 'svelte';
	import { session } from '../stores/session.svelte';

	/** Renders children only for Admin users. */
	let { children }: { children: Snippet } = $props();
</script>

{#if session.isAdmin}
	{@render children()}
{:else}
	<div class="empty" style="margin:auto">
		<h2>Restricted</h2>
		<p>This area is available to administrators only.</p>
	</div>
{/if}
