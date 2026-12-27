<script lang="ts">
	import { t } from '../i18n';
	import Icon from './Icon.svelte';
	let {
		value = $bindable(''),
		placeholder = t('common.search'),
		width = 260
	}: { value: string; placeholder?: string; width?: number } = $props();
</script>

<div class="search" style:width="{width}px">
	<Icon name="search" size={14} />
	<input type="search" bind:value {placeholder} />
</div>

<style>
	.search {
		position: relative;
		display: flex;
		align-items: center;
		color: var(--muted);
	}
	.search :global(svg) {
		position: absolute;
		left: 9px;
		pointer-events: none;
	}
	input {
		padding-left: 28px;
	}
</style>
