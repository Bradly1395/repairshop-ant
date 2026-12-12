<script lang="ts">
	import { equipment as repo, friendlyDbError } from '#lib/db/index.ts';
	import { filters } from '#lib/stores/filters.svelte.ts';
	import { lookupStore } from '#lib/stores/lookups.svelte.ts';
	import { field } from '#lib/utils/format.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import type { EquipmentListItem } from '#lib/types/index.ts';
	import DataTable, { type Column } from '#lib/components/DataTable.svelte';
	import Drawer from '#lib/components/Drawer.svelte';
	import EquipmentForm from '#lib/components/EquipmentForm.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import IdSelect from '#lib/components/IdSelect.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import SearchInput from '#lib/components/SearchInput.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import StatusSelect from '#lib/components/StatusSelect.svelte';

	const f = filters.equipment;
	let rows = $state<EquipmentListItem[]>([]);
	let loading = $state(true);
	let drawer = $state<{ open: boolean; item: EquipmentListItem | null }>({ open: false, item: null });

	const COLUMNS: Column[] = [
		{ key: 'type', label: 'Type', width: '110px' },
		{ key: 'make', label: 'Make / model' },
		{ key: 'serial_number', label: 'Serial', width: '150px' },
		{ key: 'specs', label: 'CPU · RAM · Drive' },
		{ key: 'client_name', label: 'Owner' },
		{ key: 'status', label: 'Status', width: '130px' }
	];

	const typeOptions = $derived(lookupStore.equipmentTypes.map((t) => ({ id: t.id, label: t.description })));

	async function load() {
		loading = true;
		rows = await repo.listEquipment({ search: f.search, typeId: f.typeId, statusId: f.statusId });
		loading = false;
	}
	$effect(() => {
		void [f.search, f.typeId, f.statusId];
		load();
	});

	async function saved() {
		ui.toast(drawer.item ? 'Device updated.' : 'Device registered.');
		drawer.open = false;
		await load();
	}
	async function remove() {
		const item = drawer.item;
		if (!item) return;
		if (!(await ui.confirm({ title: 'Delete device', message: 'Devices referenced by repair tickets cannot be deleted. Continue?', confirmLabel: 'Delete', danger: true }))) return;
		try {
			await repo.deleteEquipment(item.id);
			drawer.open = false;
			await load();
		} catch (e) {
			ui.error(friendlyDbError(e));
		}
	}
</script>

<PageHeader title="Equipment Registry" subtitle="Every customer device the shop has handled">
	{#snippet actions()}
		<button class="btn primary" onclick={() => (drawer = { open: true, item: null })}><Icon name="plus" size={14} /> Register device</button>
	{/snippet}
</PageHeader>

<div class="content">
	<div class="toolbar">
		<SearchInput bind:value={f.search} placeholder="Search make, model, serial, owner" width={300} />
		<IdSelect bind:value={f.typeId} options={typeOptions} placeholder="All types" />
		<StatusSelect type="equipment" bind:value={f.statusId} allowNone placeholder="All statuses" />
		<span class="spacer"></span>
		<span class="muted small tabular">{rows.length} device{rows.length === 1 ? '' : 's'}</span>
	</div>
	<div class="card fill">
		<DataTable columns={COLUMNS} {rows} {loading} selectedId={drawer.open ? drawer.item?.id : null} onselect={(r) => (drawer = { open: true, item: r })} empty="No devices match these filters.">
			{#snippet cell(r, c)}
				{#if c.key === 'make'}<strong>{[r.make, r.model].filter(Boolean).join(' ') || '—'}</strong>
				{:else if c.key === 'serial_number'}<span class="mono">{r.serial_number ?? '—'}</span>
				{:else if c.key === 'specs'}<span class="muted">{[r.cpu, r.ram, r.drive].filter(Boolean).join(' · ') || '—'}</span>
				{:else if c.key === 'status'}<StatusBadge status={r.status} />
				{:else}{field(r, c.key)}{/if}
			{/snippet}
		</DataTable>
	</div>
</div>

<Drawer open={drawer.open} title={drawer.item ? 'Edit device' : 'Register device'} subtitle={drawer.item?.client_name} onclose={() => (drawer.open = false)}>
	<EquipmentForm equipment={drawer.item} formId="equipment-form" onsaved={saved} />
	{#snippet footer()}
		{#if drawer.item}<button class="btn danger" onclick={remove}><Icon name="trash" size={13} /> Delete</button><span class="spacer"></span>{/if}
		<button class="btn" onclick={() => (drawer.open = false)}>Cancel</button>
		<button class="btn primary" type="submit" form="equipment-form">Save device</button>
	{/snippet}
</Drawer>

<style>
	.content {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: 16px 20px;
	}
	.fill {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
		overflow: hidden;
	}
</style>
