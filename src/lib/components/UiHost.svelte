<script lang="ts">
	import { ui } from '../stores/ui.svelte';
	import { t } from '../i18n';
	import Modal from './Modal.svelte';

	const req = $derived(ui.confirmRequest);
</script>

{#if req}
	<Modal open title={req.title} width={420} onclose={() => req.resolve(false)}>
		<p style="margin:0">{req.message}</p>
		{#snippet footer()}
			<button class="btn" onclick={() => req.resolve(false)}>{t('common.cancel')}</button>
			<button class="btn {req.danger ? 'danger' : 'primary'}" onclick={() => req.resolve(true)}>
				{req.confirmLabel ?? t('common.confirm')}
			</button>
		{/snippet}
	</Modal>
{/if}

<div class="toasts">
	{#each ui.toasts as t (t.id)}
		<button class="toast {t.kind}" onclick={() => ui.dismiss(t.id)}>{t.text}</button>
	{/each}
</div>

<style>
	.toasts {
		position: fixed;
		right: 16px;
		bottom: 16px;
		display: flex;
		flex-direction: column;
		gap: 8px;
		z-index: 60;
	}
	.toast {
		font: inherit;
		text-align: left;
		max-width: 380px;
		padding: 10px 14px;
		border-radius: 8px;
		border: 1px solid var(--border);
		border-left: 4px solid var(--accent);
		background: var(--surface);
		box-shadow: var(--shadow-lg);
		cursor: pointer;
	}
	.toast.error {
		border-left-color: var(--danger);
	}
	.toast.info {
		border-left-color: #2563eb;
	}
</style>
