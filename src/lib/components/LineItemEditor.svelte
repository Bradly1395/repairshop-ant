<script lang="ts">
	/** Editable repair_parts line items. Line totals are always quantity × unit price. */
	import { t } from '../i18n';
	import { lineTotal, money, sumParts } from '../utils/costs';
	import type { RepairPartDraft } from '../types';
	import Icon from './Icon.svelte';

	let { parts = $bindable() }: { parts: RepairPartDraft[] } = $props();

	const subtotal = $derived(sumParts(parts));

	function add() {
		parts.push({ part_name: '', quantity: 1, unit_price: 0, total_price: 0 });
	}
	function remove(i: number) {
		parts.splice(i, 1);
	}
	function recalc(p: RepairPartDraft) {
		p.total_price = lineTotal(p.quantity, p.unit_price);
	}
</script>

<div class="lines">
	<table class="data">
		<thead>
			<tr>
				<th>{t('lines.part')}</th>
				<th class="num" style="width:90px">{t('lines.qty')}</th>
				<th class="num" style="width:120px">{t('lines.unitPrice')}</th>
				<th class="num" style="width:110px">{t('lines.lineTotal')}</th>
				<th style="width:36px"></th>
			</tr>
		</thead>
		<tbody>
			{#each parts as p, i (p)}
				<tr>
					<td><input bind:value={p.part_name} placeholder={t('lines.partPh')} /></td>
					<td><input type="number" min="0" step="1" bind:value={p.quantity} oninput={() => recalc(p)} /></td>
					<td><input type="number" min="0" step="0.01" bind:value={p.unit_price} oninput={() => recalc(p)} /></td>
					<td class="num"><strong>{money(lineTotal(p.quantity, p.unit_price))}</strong></td>
					<td><button type="button" class="icon-btn" title={t('lines.remove')} onclick={() => remove(i)}><Icon name="trash" size={14} /></button></td>
				</tr>
			{/each}
			{#if !parts.length}
				<tr><td colspan="5" class="muted small" style="text-align:center;padding:14px">{t('lines.empty')}</td></tr>
			{/if}
		</tbody>
		<tfoot>
			<tr>
				<td colspan="3"><button type="button" class="btn sm" onclick={add}><Icon name="plus" size={13} /> {t('lines.add')}</button></td>
				<td class="num"><strong>{money(subtotal)}</strong></td>
				<td></td>
			</tr>
		</tfoot>
	</table>
</div>

<style>
	.lines {
		border: 1px solid var(--border);
		border-radius: var(--radius);
		overflow: hidden;
	}
	td {
		padding: 4px 6px !important;
	}
	input {
		min-height: 28px;
		padding: 4px 6px;
	}
	tfoot td {
		background: var(--surface-2);
		border-top: 1px solid var(--border);
	}
</style>
