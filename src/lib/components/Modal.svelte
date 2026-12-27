<script lang="ts">
	import type { Snippet } from 'svelte';
	import { t } from '../i18n';
	import Icon from './Icon.svelte';

	let {
		open,
		title,
		width = 480,
		onclose,
		children,
		footer,
		class: klass = ''
	}: {
		open: boolean;
		title: string;
		width?: number;
		onclose: () => void;
		children: Snippet;
		footer?: Snippet;
		class?: string;
	} = $props();
</script>

<svelte:window onkeydown={(e) => open && e.key === 'Escape' && onclose()} />

{#if open}
	<div class="overlay no-print-bg" role="presentation" onclick={(e) => e.target === e.currentTarget && onclose()}>
		<div class="modal {klass}" style:width="{width}px" role="dialog" aria-modal="true" aria-label={title}>
			<header class="no-print">
				<h2 class="grow">{title}</h2>
				<button class="icon-btn" onclick={onclose} aria-label={t('common.close')}><Icon name="x" /></button>
			</header>
			<div class="body">{@render children()}</div>
			{#if footer}<footer class="no-print">{@render footer()}</footer>{/if}
		</div>
	</div>
{/if}

<style>
	.overlay {
		position: fixed;
		inset: 0;
		background: rgb(15 23 42 / 0.4);
		display: grid;
		place-items: center;
		z-index: 50;
		padding: 24px;
	}
	.modal {
		max-width: 100%;
		max-height: 100%;
		display: flex;
		flex-direction: column;
		background: var(--surface);
		border-radius: 10px;
		box-shadow: var(--shadow-lg);
		overflow: hidden;
	}
	header {
		display: flex;
		align-items: center;
		padding: 12px 16px;
		border-bottom: 1px solid var(--border);
	}
	.body {
		padding: 16px;
		overflow: auto;
	}
	footer {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
		padding: 12px 16px;
		border-top: 1px solid var(--border);
		background: var(--surface-2);
	}
	@media print {
		.overlay {
			position: static;
			background: none;
			padding: 0;
		}
		.modal {
			box-shadow: none;
			max-height: none;
			overflow: visible;
		}
		.body {
			overflow: visible;
			padding: 0;
		}
	}
</style>
