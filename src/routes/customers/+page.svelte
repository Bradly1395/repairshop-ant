<script lang="ts">
	import { goto } from '$app/navigation';
	import { customers as repo, equipment as equipmentRepo, repairs as repairsRepo, friendlyDbError } from '#lib/db/index.ts';
	import { filters } from '#lib/stores/filters.svelte.ts';
	import { field } from '#lib/utils/format.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import { money } from '#lib/utils/costs.ts';
	import { fmtDate } from '#lib/utils/dates.ts';
	import type { CustomerListItem, EquipmentListItem, RepairListItem } from '#lib/types/index.ts';
	import CustomerForm from '#lib/components/CustomerForm.svelte';
	import DataTable, { type Column } from '#lib/components/DataTable.svelte';
	import Drawer from '#lib/components/Drawer.svelte';
	import EquipmentForm from '#lib/components/EquipmentForm.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import SearchInput from '#lib/components/SearchInput.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';

	const f = filters.customers;

	let rows = $state<CustomerListItem[]>([]);
	let loading = $state(true);
	let selectedId = $state<number | null>(null);
	let devices = $state<EquipmentListItem[]>([]);
	let history = $state<RepairListItem[]>([]);

	let customerDrawer = $state<{ open: boolean; customer: CustomerListItem | null }>({ open: false, customer: null });
	let deviceDrawer = $state<{ open: boolean; device: EquipmentListItem | null }>({ open: false, device: null });

	const selected = $derived(rows.find((r) => r.id === selectedId) ?? null);

	const COLUMNS: Column[] = [
		{ key: 'full_name', label: 'Customer' },
		{ key: 'phone', label: 'Phone', width: '130px' },
		{ key: 'contact_person', label: 'Contact' },
		{ key: 'equipment_count', label: 'Devices', align: 'right', width: '80px' },
		{ key: 'open_repairs', label: 'Open tickets', align: 'right', width: '100px' }
	];
	const DEVICE_COLUMNS: Column[] = [
		{ key: 'type', label: 'Type', width: '100px' },
		{ key: 'make', label: 'Make / model' },
		{ key: 'serial_number', label: 'Serial', width: '140px' },
		{ key: 'status', label: 'Status', width: '120px' }
	];

	async function load() {
		loading = true;
		rows = await repo.listCustomers(f.search);
		loading = false;
	}
	async function loadDetail(id: number | null) {
		if (!id) return void ((devices = []), (history = []));
		[devices, history] = await Promise.all([
			equipmentRepo.listEquipment({ clientId: id }),
			repairsRepo.listRepairs({ clientId: id })
		]);
	}

	$effect(() => {
		void f.search;
		load();
	});
	$effect(() => {
		loadDetail(selectedId);
	});

	async function customerSaved(id: number) {
		ui.toast(customerDrawer.customer ? 'Customer updated.' : 'Customer added.');
		customerDrawer.open = false;
		await load();
		selectedId = id;
	}
	async function deviceSaved() {
		ui.toast(deviceDrawer.device ? 'Device updated.' : 'Device added.');
		deviceDrawer.open = false;
		await Promise.all([load(), loadDetail(selectedId)]);
	}
	async function removeCustomer() {
		if (!selected) return;
		const ok = await ui.confirm({ title: 'Delete customer', message: `Delete ${selected.full_name}? Customers with devices, repairs or field jobs cannot be deleted.`, confirmLabel: 'Delete', danger: true });
		if (!ok) return;
		try {
			await repo.deleteCustomer(selected.id);
			selectedId = null;
			ui.toast('Customer deleted.');
			await load();
		} catch (e) {
			ui.error(friendlyDbError(e));
		}
	}
	async function removeDevice(d: EquipmentListItem) {
		const ok = await ui.confirm({ title: 'Delete device', message: `Delete ${d.make ?? ''} ${d.model ?? ''}?`, confirmLabel: 'Delete', danger: true });
		if (!ok) return;
		try {
			await equipmentRepo.deleteEquipment(d.id);
			deviceDrawer.open = false;
			await Promise.all([load(), loadDetail(selectedId)]);
		} catch (e) {
			ui.error(friendlyDbError(e));
		}
	}
</script>

<PageHeader title="Customers & Devices" subtitle="Clients, their equipment and repair history">
	{#snippet actions()}
		<button class="btn primary" onclick={() => (customerDrawer = { open: true, customer: null })}><Icon name="plus" size={14} /> New customer</button>
	{/snippet}
</PageHeader>

<div class="split">
	<section class="list">
		<div class="toolbar"><SearchInput bind:value={f.search} placeholder="Search name, phone, email, contact" width={320} /></div>
		<div class="card fill">
			<DataTable columns={COLUMNS} {rows} {loading} {selectedId} onselect={(r) => (selectedId = r.id)} empty="No customers yet.">
				{#snippet cell(r, c)}
					{#if c.key === 'full_name'}<strong>{r.full_name}</strong>{#if r.email}<div class="muted small">{r.email}</div>{/if}
					{:else}{field(r, c.key)}{/if}
				{/snippet}
			</DataTable>
		</div>
	</section>

	<section class="detail">
		{#if selected}
			<div class="card">
				<div class="card-head">
					<h2 class="grow">{selected.full_name}</h2>
					<button class="btn sm" onclick={() => (customerDrawer = { open: true, customer: selected })}><Icon name="edit" size={13} /> Edit</button>
					<button class="btn sm danger" onclick={removeCustomer}><Icon name="trash" size={13} /></button>
				</div>
				<dl class="card-body facts">
					<dt>Phone</dt><dd>{selected.phone ?? '—'}</dd>
					<dt>Email</dt><dd>{selected.email ?? '—'}</dd>
					<dt>Contact</dt><dd>{selected.contact_person ?? '—'}</dd>
					<dt>Address</dt><dd style="white-space:pre-line">{selected.address ?? '—'}</dd>
				</dl>
			</div>

			<div class="card">
				<div class="card-head">
					<h3 class="grow">Devices <span class="muted tabular">({devices.length})</span></h3>
					<button class="btn sm" onclick={() => (deviceDrawer = { open: true, device: null })}><Icon name="plus" size={13} /> Add device</button>
				</div>
				<DataTable columns={DEVICE_COLUMNS} rows={devices} onselect={(d) => (deviceDrawer = { open: true, device: d })} empty="No devices registered.">
					{#snippet cell(d, c)}
						{#if c.key === 'make'}{[d.make, d.model].filter(Boolean).join(' ') || '—'}
						{:else if c.key === 'serial_number'}<span class="mono">{d.serial_number ?? '—'}</span>
						{:else if c.key === 'status'}<StatusBadge status={d.status} />
						{:else}{d.type ?? '—'}{/if}
					{/snippet}
				</DataTable>
			</div>

			<div class="card">
				<div class="card-head"><h3 class="grow">Repair history <span class="muted tabular">({history.length})</span></h3></div>
				<DataTable
					columns={[{ key: 'ticket_number', label: 'Ticket', width: '120px' }, { key: 'date_opened', label: 'Opened', width: '110px' }, { key: 'equipment_label', label: 'Device' }, { key: 'status', label: 'Status', width: '130px' }, { key: 'total_cost', label: 'Total', align: 'right', width: '90px' }]}
					rows={history}
					onselect={(r) => goto(`/repairs?id=${r.id}`)}
					empty="No repairs on file."
				>
					{#snippet cell(r, c)}
						{#if c.key === 'ticket_number'}<span class="mono">{r.ticket_number}</span>
						{:else if c.key === 'date_opened'}{fmtDate(r.date_opened)}
						{:else if c.key === 'status'}<StatusBadge status={r.status} />
						{:else if c.key === 'total_cost'}{money(r.total_cost)}
						{:else}{r.equipment_label ?? '—'}{/if}
					{/snippet}
				</DataTable>
			</div>
		{:else}
			<div class="empty card">Select a customer to see their devices and repair history.</div>
		{/if}
	</section>
</div>

<Drawer open={customerDrawer.open} title={customerDrawer.customer ? 'Edit customer' : 'New customer'} width={480} onclose={() => (customerDrawer.open = false)}>
	<CustomerForm customer={customerDrawer.customer} formId="customer-form" onsaved={customerSaved} />
	{#snippet footer()}
		<button class="btn" onclick={() => (customerDrawer.open = false)}>Cancel</button>
		<button class="btn primary" type="submit" form="customer-form">Save customer</button>
	{/snippet}
</Drawer>

<Drawer open={deviceDrawer.open} title={deviceDrawer.device ? 'Edit device' : 'Add device'} subtitle={selected?.full_name} onclose={() => (deviceDrawer.open = false)}>
	<EquipmentForm equipment={deviceDrawer.device} clientId={selectedId} lockClient={!deviceDrawer.device} formId="device-form" onsaved={deviceSaved} />
	{#snippet footer()}
		{#if deviceDrawer.device}
			<button class="btn danger" onclick={() => deviceDrawer.device && removeDevice(deviceDrawer.device)}><Icon name="trash" size={13} /> Delete</button>
			<span class="spacer"></span>
		{/if}
		<button class="btn" onclick={() => (deviceDrawer.open = false)}>Cancel</button>
		<button class="btn primary" type="submit" form="device-form">Save device</button>
	{/snippet}
</Drawer>

<style>
	.split {
		flex: 1;
		min-height: 0;
		display: grid;
		grid-template-columns: minmax(420px, 1fr) minmax(460px, 1fr);
		gap: 16px;
		padding: 16px 20px;
	}
	.list,
	.detail {
		display: flex;
		flex-direction: column;
		gap: 12px;
		min-height: 0;
	}
	.detail {
		overflow: auto;
	}
	.fill {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
		overflow: hidden;
	}
	.facts {
		display: grid;
		grid-template-columns: 90px 1fr;
		gap: 6px 12px;
		margin: 0;
	}
	dt {
		color: var(--muted);
		font-size: 12px;
	}
	dd {
		margin: 0;
	}
</style>
