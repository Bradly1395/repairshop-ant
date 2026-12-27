<script lang="ts">
	import { LOCALES, t } from '../i18n';
	import { localeStore } from '../i18n/locale.svelte';

	let { dark = false }: { dark?: boolean } = $props();
</script>

<div class="lang" class:dark role="group" aria-label={t('common.language')}>
	{#each LOCALES as l (l.code)}
		<button
			type="button"
			class:active={localeStore.locale === l.code}
			aria-pressed={localeStore.locale === l.code}
			title={l.label}
			onclick={() => localeStore.set(l.code)}
		>
			{l.code.toUpperCase()}
		</button>
	{/each}
</div>

<style>
	.lang {
		display: inline-flex;
		border: 1px solid var(--border);
		border-radius: 6px;
		padding: 2px;
		background: var(--surface-2);
		gap: 2px;
	}
	button {
		border: 0;
		background: transparent;
		color: var(--muted);
		font: inherit;
		font-size: 11px;
		font-weight: 600;
		letter-spacing: 0.04em;
		padding: 3px 8px;
		border-radius: 4px;
		cursor: pointer;
	}
	button:hover {
		color: var(--text);
	}
	button.active {
		background: var(--surface);
		color: var(--text);
		box-shadow: 0 1px 2px rgb(15 23 42 / 0.08);
	}

	.lang.dark {
		background: #0b1220;
		border-color: #1e293b;
		width: 100%;
	}
	.lang.dark button {
		flex: 1;
		color: #94a3b8;
	}
	.lang.dark button:hover {
		color: #e2e8f0;
	}
	.lang.dark button.active {
		background: #1e293b;
		color: #5eead4;
		box-shadow: none;
	}
</style>
