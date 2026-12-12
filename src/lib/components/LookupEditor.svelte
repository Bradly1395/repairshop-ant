<script lang="ts">
	/**
	 * Inline editor for description-only lookup rows (user types, equipment types, statuses).
	 * All persistence goes through the callbacks so the component stays table-agnostic.
	 */
	import { friendlyDbError } from '../db/client';
	import { ui } from '../stores/ui.svelte';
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
		if (await run(() => create(newValue), `${noun} added.`)) newValue = '';
	}
	async function saveEdit(r: Row) {
		if (!editValue.trim() || editValue.trim() === r.description) return void (editingId = null);
		if (await run(() => update(r.id, editValue), `${noun} renamed.`)) editingId = null;
	}
	async function del(r: Row) {
		if (counts[r.id]) return ui.error(`"${r.description}" is used by ${counts[r.id]} record(s) and cannot be deleted.`);
		if (!(await ui.confirm({ title: `Delete ${noun.toLowerCase()}`, message: `Delete "${r.description}"?`, confirmLabel: 'Delete', danger: true }))) return;
		await run(() => remove(r.id), `${noun} deleted.`);
	}
</script>

<table class="data">
	<thead>
		<tr><th>Description</th><th class="num" style="width:110px">In use</th><th style="width:120px"></th></tr>
	</thead>
	<tbody>
		{#each rows as r (r.id)}
			<tr>
				<td>
					{#if editingId === r.id}
						<!-- svelte-ignore a11y_autofocus -->
						<input bind:value={editValue} autofocus onkeydown={(e) => { if (e.key === 'Enter') saveEdit(r); if (e.key === 'Escape') editingId = null; }} />
					{:else if asStatus}<StatusBadge status={r.description} />
					{:else}{r.description}{/if}
					{#if isProtected(r)}<span class="muted small" title="Used by built-in app logic"> · system</span>{/if}
				</td>
				<td class="num">{counts[r.id] ?? '…'}</td>
				<td class="num">
					{#if editingId === r.id}
						<button class="btn sm primary" onclick={() => saveEdit(r)}>Save</button>
						<button class="btn sm ghost" onclick={() => (editingId = null)}>Cancel</button>
					{:else}
						<button class="icon-btn" title="Rename" disabled={isProtected(r)} onclick={() => ((editingId = r.id), (editValue = r.description))}><Icon name="edit" size={14} /></button>
						<button class="icon-btn" title="Delete" disabled={isProtected(r)} onclick={() => del(r)}><Icon name="trash" size={14} /></button>
					{/if}
				</td>
			</tr>
		{/each}
	</tbody>
</table>

<form class="add row" onsubmit={add}>
	<input bind:value={newValue} placeholder="New {noun.toLowerCase()}…" />
	<button class="btn" disabled={!newValue.trim()}><Icon name="plus" size={13} /> Add</button>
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
