<script lang="ts">
	import type { Snippet } from 'svelte';
	import { session } from '../stores/session.svelte';
	import { t } from '../i18n';

	/** Renders children only for Admin users. */
	let { children }: { children: Snippet } = $props();
</script>

{#if session.isAdmin}
	{@render children()}
{:else}
	<div class="empty" style="margin:auto">
		<h2>{t('guard.title')}</h2>
		<p>{t('guard.message')}</p>
	</div>
{/if}
