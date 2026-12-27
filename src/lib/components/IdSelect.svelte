<script lang="ts">
	/**
	 * Dropdown bound to a numeric foreign key (or null). Used for every FK field so option lists
	 * and the "none" choice behave the same everywhere.
	 */
	import { t } from '../i18n';

	let {
		value = $bindable(),
		options,
		placeholder = t('common.select'),
		allowNone = true,
		disabled = false,
		required = false,
		onchange
	}: {
		value: number | null;
		options: { id: number; label: string }[];
		placeholder?: string;
		allowNone?: boolean;
		disabled?: boolean;
		required?: boolean;
		onchange?: (v: number | null) => void;
	} = $props();
</script>

<select bind:value {disabled} {required} onchange={() => onchange?.(value)}>
	{#if allowNone || value === null}
		<option value={null}>{placeholder}</option>
	{/if}
	{#each options as o (o.id)}
		<option value={o.id}>{o.label}</option>
	{/each}
</select>
