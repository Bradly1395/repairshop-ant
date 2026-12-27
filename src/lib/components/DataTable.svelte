<script lang="ts" module>
	export interface Column {
		key: string;
		label: string;
		align?: 'left' | 'right' | 'center';
		width?: string;
	}
</script>

<script lang="ts" generics="T extends { id: number }">
	import type { Snippet } from 'svelte';
	import { t } from '../i18n';

	let {
		columns,
		rows,
		selectedId = null,
		onselect,
		cell,
		empty = t('common.noRecords'),
		loading = false
	}: {
		columns: Column[];
		rows: T[];
		selectedId?: number | null;
		onselect?: (row: T) => void;
		/** Custom cell renderer; falls back to the raw field value. */
		cell?: Snippet<[T, Column]>;
		empty?: string;
		loading?: boolean;
	} = $props();

	function raw(row: T, key: string): string {
		const v = (row as Record<string, unknown>)[key];
		return v === null || v === undefined || v === '' ? '—' : String(v);
	}
</script>

<div class="table-wrap">
	<table class="data">
		<thead>
			<tr>
				{#each columns as c (c.key)}
					<th style:width={c.width} style:text-align={c.align ?? 'left'}>{c.label}</th>
				{/each}
			</tr>
		</thead>
		<tbody>
			{#each rows as row (row.id)}
				<tr
					class:clickable={!!onselect}
					class:selected={row.id === selectedId}
					onclick={() => onselect?.(row)}
				>
					{#each columns as c (c.key)}
						<td style:text-align={c.align ?? 'left'} class:num={c.align === 'right'}>
							{#if cell}{@render cell(row, c)}{:else}{raw(row, c.key)}{/if}
						</td>
					{/each}
				</tr>
			{/each}
		</tbody>
	</table>
	{#if !rows.length}
		<div class="empty">{loading ? t('common.loading') : empty}</div>
	{/if}
</div>
