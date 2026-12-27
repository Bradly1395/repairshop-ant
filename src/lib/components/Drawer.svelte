<script lang="ts">
	import type { Snippet } from 'svelte';
	import { t } from '../i18n';
	import Icon from './Icon.svelte';

	let {
		open,
		title,
		subtitle,
		width = 560,
		onclose,
		children,
		footer
	}: {
		open: boolean;
		title: string;
		subtitle?: string;
		width?: number;
		onclose: () => void;
		children: Snippet;
		footer?: Snippet;
	} = $props();

	function onkey(e: KeyboardEvent) {
		if (open && e.key === 'Escape') onclose();
	}
</script>

<svelte:window onkeydown={onkey} />

{#if open}
	<div class="scrim" role="presentation" onclick={onclose}></div>
	<div class="drawer" style:width="{width}px" role="dialog" aria-modal="true" aria-label={title}>
		<header>
			<div class="grow">
				<h2>{title}</h2>
				{#if subtitle}<div class="muted small">{subtitle}</div>{/if}
			</div>
			<button class="icon-btn" onclick={onclose} aria-label={t('common.close')}><Icon name="x" /></button>
		</header>
		<div class="body">{@render children()}</div>
		{#if footer}<footer>{@render footer()}</footer>{/if}
	</div>
{/if}

<style>
	.scrim {
		position: fixed;
		inset: 0;
		background: rgb(15 23 42 / 0.28);
		z-index: 40;
	}
	.drawer {
		position: fixed;
		top: 0;
		right: 0;
		bottom: 0;
		max-width: 96vw;
		background: var(--surface);
		box-shadow: var(--shadow-lg);
		z-index: 41;
		display: flex;
		flex-direction: column;
		animation: slide 0.16s ease-out;
	}
	@keyframes slide {
		from { transform: translateX(24px); opacity: 0; }
	}
	header {
		display: flex;
		align-items: flex-start;
		gap: 8px;
		padding: 14px 16px;
		border-bottom: 1px solid var(--border);
	}
	.body {
		flex: 1;
		overflow: auto;
		padding: 16px;
	}
	footer {
		display: flex;
		gap: 8px;
		justify-content: flex-end;
		padding: 12px 16px;
		border-top: 1px solid var(--border);
		background: var(--surface-2);
	}
</style>
