<script lang="ts">
	/** Status dropdown strictly limited to one `status_type` scope. */
	import { lookupStore } from '../stores/lookups.svelte';
	import { t, tl } from '../i18n';
	import type { StatusType } from '../types';
	import IdSelect from './IdSelect.svelte';

	let {
		value = $bindable(),
		type,
		placeholder = t('common.statusPh'),
		allowNone = false,
		onchange
	}: {
		value: number | null;
		type: StatusType;
		placeholder?: string;
		allowNone?: boolean;
		onchange?: (v: number | null) => void;
	} = $props();

	const options = $derived(
		lookupStore.statusesFor(type).map((s) => ({ id: s.id, label: tl(s.description) }))
	);
</script>

<IdSelect bind:value {options} {placeholder} {allowNone} {onchange} />
