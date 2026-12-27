<script lang="ts">
	import { goto } from '$app/navigation';
	import { customers as repo, equipment as equipmentRepo, repairs as repairsRepo, friendlyDbError } from '#lib/db/index.ts';
	import { filters } from '#lib/stores/filters.svelte.ts';
	import { field } from '#lib/utils/format.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import { t, tl } from '#lib/i18n/index.ts';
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
		{ key: 'full_name', label: t('common.customer') },
		{ key: 'phone', label: t('common.phone'), width: '130px' },
		{ key: 'contact_person', label: t('common.contact') },
		{ key: 'equipment_count', label: t('customers.col.devices'), align: 'right', width: '80px' },
		{ key: 'open_repairs', label: t('customers.col.openTickets'), align: 'right', width: '100px' }
	];
	const DEVICE_COLUMNS: Column[] = [
		{ key: 'type', label: t('common.type'), width: '100px' },
		{ key: 'make', label: t('common.makeModel') },
		{ key: 'serial_number', label: t('common.serial'), width: '140px' },
		{ key: 'status', label: t('common.status'), width: '120px' }
	];
	const HISTORY_COLUMNS: Column[] = [
		{ key: 'ticket_number', label: t('common.ticket'), width: '120px' },
		{ key: 'date_opened', label: t('common.opened'), width: '110px' },
		{ key: 'equipment_label', label: t('common.device') },
		{ key: 'status', label: t('common.status'), width: '130px' },
		{ key: 'total_cost', label: t('common.total'), align: 'right', width: '90px' }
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
		ui.toast(customerDrawer.customer ? t('customers.updated') : t('customers.added'));
		customerDrawer.open = false;
		await load();
		selectedId = id;
	}
	async function deviceSaved() {
		ui.toast(deviceDrawer.device ? t('devices.updated') : t('devices.added'));
		deviceDrawer.open = false;
		await Promise.all([load(), loadDetail(selectedId)]);
	}
	async function removeCustomer() {
		if (!selected) return;
		const ok = await ui.confirm({
			title: t('customers.deleteTitle'),
			message: t('customers.deleteMsg', { name: selected.full_name }),
			confirmLabel: t('common.delete'),
			danger: true
		});
		if (!ok) return;
		try {
			await repo.deleteCustomer(selected.id);
			selectedId = null;
			ui.toast(t('customers.deleted'));
			await load();
		} catch (e) {
			ui.error(friendlyDbError(e));
		}
	}
	async function removeDevice(d: EquipmentListItem) {
		const name = [d.make, d.model].filter(Boolean).join(' ') || t('common.unnamedDevice');
		const ok = await ui.confirm({
			title: t('devices.deleteTitle'),
			message: t('devices.deleteMsg', { name }),
			confirmLabel: t('common.delete'),
			danger: true
		});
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

<PageHeader title={t('customers.title')} subtitle={t('customers.subtitle')}>
	{#snippet actions()}
		<button class="btn primary" onclick={() => (customerDrawer = { open: true, customer: null })}><Icon name="plus" size={14} /> {t('customers.new')}</button>
	{/snippet}
</PageHeader>

<div class="split">
	<section class="list">
		<div class="toolbar"><SearchInput bind:value={f.search} placeholder={t('customers.searchPh')} width={320} /></div>
		<div class="card fill">
			<DataTable columns={COLUMNS} {rows} {loading} {selectedId} onselect={(r) => (selectedId = r.id)} empty={t('customers.empty')}>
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
					<button class="btn sm" onclick={() => (customerDrawer = { open: true, customer: selected })}><Icon name="edit" size={13} /> {t('common.edit')}</button>
					<button class="btn sm danger" onclick={removeCustomer} title={t('common.delete')}><Icon name="trash" size={13} /></button>
				</div>
				<dl class="card-body facts">
					<dt>{t('common.phone')}</dt><dd>{selected.phone ?? '—'}</dd>
					<dt>{t('common.email')}</dt><dd>{selected.email ?? '—'}</dd>
					<dt>{t('common.contact')}</dt><dd>{selected.contact_person ?? '—'}</dd>
					<dt>{t('common.address')}</dt><dd style="white-space:pre-line">{selected.address ?? '—'}</dd>
				</dl>
			</div>

			<div class="card">
				<div class="card-head">
					<h3 class="grow">{t('customers.devices')} <span class="muted tabular">({devices.length})</span></h3>
					<button class="btn sm" onclick={() => (deviceDrawer = { open: true, device: null })}><Icon name="plus" size={13} /> {t('customers.addDevice')}</button>
				</div>
				<DataTable columns={DEVICE_COLUMNS} rows={devices} onselect={(d) => (deviceDrawer = { open: true, device: d })} empty={t('customers.noDevices')}>
					{#snippet cell(d, c)}
						{#if c.key === 'make'}{[d.make, d.model].filter(Boolean).join(' ') || '—'}
						{:else if c.key === 'serial_number'}<span class="mono">{d.serial_number ?? '—'}</span>
						{:else if c.key === 'status'}<StatusBadge status={d.status} />
						{:else}{d.type ? tl(d.type) : '—'}{/if}
					{/snippet}
				</DataTable>
			</div>

			<div class="card">
				<div class="card-head"><h3 class="grow">{t('customers.history')} <span class="muted tabular">({history.length})</span></h3></div>
				<DataTable
					columns={HISTORY_COLUMNS}
					rows={history}
					onselect={(r) => goto(`/repairs?id=${r.id}`)}
					empty={t('customers.noHistory')}
				>
					{#snippet cell(r, c)}
						{#if c.key === 'ticket_number'}<span class="mono">{r.ticket_number}</span>
						{:else if c.key === 'date_opened'}{fmtDate(r.date_opened)}
						{:else if c.key === 'status'}<StatusBadge status={r.status} />
						{:else if c.key === 'total_cost'}{money(r.total_cost)}
						{:else}{repairsRepo.repairEquipmentLabel(r) || '—'}{/if}
					{/snippet}
				</DataTable>
			</div>
		{:else}
			<div class="empty card">{t('customers.selectPrompt')}</div>
		{/if}
	</section>
</div>

<Drawer open={customerDrawer.open} title={customerDrawer.customer ? t('customers.editTitle') : t('customers.new')} width={480} onclose={() => (customerDrawer.open = false)}>
	<CustomerForm customer={customerDrawer.customer} formId="customer-form" onsaved={customerSaved} />
	{#snippet footer()}
		<button class="btn" onclick={() => (customerDrawer.open = false)}>{t('common.cancel')}</button>
		<button class="btn primary" type="submit" form="customer-form">{t('customers.saveBtn')}</button>
	{/snippet}
</Drawer>

<Drawer open={deviceDrawer.open} title={deviceDrawer.device ? t('devices.editTitle') : t('devices.addTitle')} subtitle={selected?.full_name} onclose={() => (deviceDrawer.open = false)}>
	<EquipmentForm equipment={deviceDrawer.device} clientId={selectedId} lockClient={!deviceDrawer.device} formId="device-form" onsaved={deviceSaved} />
	{#snippet footer()}
		{#if deviceDrawer.device}
			<button class="btn danger" onclick={() => deviceDrawer.device && removeDevice(deviceDrawer.device)}><Icon name="trash" size={13} /> {t('common.delete')}</button>
			<span class="spacer"></span>
		{/if}
		<button class="btn" onclick={() => (deviceDrawer.open = false)}>{t('common.cancel')}</button>
		<button class="btn primary" type="submit" form="device-form">{t('devices.save')}</button>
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
