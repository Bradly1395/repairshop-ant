<script lang="ts">
	/**
	 * Inline editor for description-only lookup rows (user types, equipment types, statuses).
	 * All persistence goes through the callbacks so the component stays table-agnostic.
	 */
	import { friendlyDbError } from '../db/client';
	import { ui } from '../stores/ui.svelte';
	import { t, tl } from '../i18n';
	import Icon from './Icon.svelte';
	import StatusBadge from './StatusBadge.svelte';

	interface Row {
		id: number;
		description: string;
	}

	let {
		rows,
		noun,
		asStatus = false,
		protectedNames = [],
		create,
		update,
		remove,
		usage,
		onchanged
	}: {
		rows: Row[];
		noun: string;
		/** Render values as status pills (statuses tab). */
		asStatus?: boolean;
		/** Values the app logic depends on; renaming/deleting them is blocked. */
		protectedNames?: string[];
		create: (description: string) => Promise<unknown>;
		update: (id: number, description: string) => Promise<unknown>;
		remove: (id: number) => Promise<unknown>;
		usage: (id: number) => Promise<number>;
		onchanged: () => void | Promise<void>;
	} = $props();

	let newValue = $state('');
	let editingId = $state<number | null>(null);
	let editValue = $state('');
	let counts = $state<Record<number, number>>({});

	$effect(() => {
		const ids = rows.map((r) => r.id);
		Promise.all(ids.map(async (id) => [id, await usage(id)] as const)).then((pairs) => {
			counts = Object.fromEntries(pairs);
		});
	});

	const isProtected = (r: Row) => protectedNames.some((n) => n.toLowerCase() === r.description.toLowerCase());

	async function run(fn: () => Promise<unknown>, okMsg: string) {
		try {
			await fn();
			ui.toast(okMsg);
			await onchanged();
			return true;
		} catch (e) {
			ui.error(friendlyDbError(e));
			return false;
		}
	}

	async function add(e: SubmitEvent) {
		e.preventDefault();
		if (!newValue.trim()) return;
		if (await run(() => create(newValue), t('lookup.added', { noun }))) newValue = '';
	}
	async function saveEdit(r: Row) {
		if (!editValue.trim() || editValue.trim() === r.description) return void (editingId = null);
		if (await run(() => update(r.id, editValue), t('lookup.renamed', { noun }))) editingId = null;
	}
	async function del(r: Row) {
		const label = tl(r.description);
		if (counts[r.id]) return ui.error(t('lookup.inUse', { name: label, count: counts[r.id] }));
		if (
			!(await ui.confirm({
				title: t('lookup.deleteTitle', { noun: noun.toLowerCase() }),
				message: t('lookup.deleteMsg', { name: label }),
				confirmLabel: t('common.delete'),
				danger: true
			}))
		)
			return;
		await run(() => remove(r.id), t('lookup.deleted', { noun }));
	}
</script>

<table class="data">
	<thead>
		<tr><th>{t('common.description')}</th><th class="num" style="width:110px">{t('lookup.col.inUse')}</th><th style="width:120px"></th></tr>
	</thead>
	<tbody>
		{#each rows as r (r.id)}
			{@const shown = tl(r.description)}
			<tr>
				<td>
					{#if editingId === r.id}
						<!-- svelte-ignore a11y_autofocus -->
						<input bind:value={editValue} autofocus onkeydown={(e) => { if (e.key === 'Enter') saveEdit(r); if (e.key === 'Escape') editingId = null; }} />
					{:else}
						{#if asStatus}<StatusBadge status={r.description} />
						{:else}{shown}{/if}
						{#if shown !== r.description}<span class="muted small"> ({r.description})</span>{/if}
					{/if}
					{#if isProtected(r)}<span class="muted small" title={t('lookup.systemTitle')}> · {t('lookup.system')}</span>{/if}
				</td>
				<td class="num">{counts[r.id] ?? '…'}</td>
				<td class="num">
					{#if editingId === r.id}
						<button class="btn sm primary" onclick={() => saveEdit(r)}>{t('common.save')}</button>
						<button class="btn sm ghost" onclick={() => (editingId = null)}>{t('common.cancel')}</button>
					{:else}
						<button class="icon-btn" title={t('common.rename')} disabled={isProtected(r)} onclick={() => ((editingId = r.id), (editValue = r.description))}><Icon name="edit" size={14} /></button>
						<button class="icon-btn" title={t('common.delete')} disabled={isProtected(r)} onclick={() => del(r)}><Icon name="trash" size={14} /></button>
					{/if}
				</td>
			</tr>
		{/each}
	</tbody>
</table>

<form class="add row" onsubmit={add}>
	<input bind:value={newValue} placeholder={t('lookup.newPh', { noun: noun.toLowerCase() })} />
	<button class="btn" disabled={!newValue.trim()}><Icon name="plus" size={13} /> {t('common.add')}</button>
</form>

<style>
	.add {
		padding: 10px;
		border-top: 1px solid var(--border);
		background: var(--surface-2);
	}
	.add input {
		max-width: 340px;
	}
	.icon-btn:disabled {
		opacity: 0.3;
		cursor: not-allowed;
	}
</style>
