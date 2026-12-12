<script lang="ts" generics="V extends string | number | null">
	let {
		options,
		value = $bindable()
	}: {
		options: { value: V; label: string; count?: number }[];
		value: V;
	} = $props();
</script>

<div class="pills" role="tablist">
	{#each options as o (o.value)}
		<button
			role="tab"
			aria-selected={value === o.value}
			class:active={value === o.value}
			onclick={() => (value = o.value)}
		>
			{o.label}
			{#if o.count !== undefined}<span class="count">{o.count}</span>{/if}
		</button>
	{/each}
</div>

<style>
	.pills {
		display: inline-flex;
		gap: 2px;
		padding: 3px;
		background: #e2e8f0;
		border-radius: 8px;
	}
	button {
		font: inherit;
		font-size: 12.5px;
		font-weight: 600;
		color: var(--text-2);
		background: transparent;
		border: none;
		border-radius: 6px;
		padding: 4px 10px;
		cursor: pointer;
		display: inline-flex;
		gap: 6px;
		align-items: center;
	}
	button:hover {
		color: var(--text);
	}
	button.active {
		background: var(--surface);
		color: var(--text);
		box-shadow: var(--shadow);
	}
	.count {
		font-variant-numeric: tabular-nums;
		font-size: 11px;
		color: var(--muted);
	}
</style>
