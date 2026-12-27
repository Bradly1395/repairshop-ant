<script lang="ts">
	/**
	 * Repair ticket editor. Mount with `{#key repairId}` so every ticket gets fresh state.
	 * Costs: line totals and parts/labor roll-up are computed live and recomputed on save.
	 */
	import { onMount } from 'svelte';
	import {
		customers as customersRepo,
		equipment as equipmentRepo,
		repairs as repo,
		users as usersRepo,
		friendlyDbError
	} from '../db/index';
	import { lookupStore } from '../stores/lookups.svelte';
	import { session } from '../stores/session.svelte';
	import { ui } from '../stores/ui.svelte';
	import { t, tl } from '../i18n';
	import { money, repairTotals } from '../utils/costs';
	import { today } from '../utils/dates';
	import type { Customer, EquipmentListItem, RepairInput, RepairListItem, RepairPart, RepairPartDraft } from '../types';
	import CustomerForm from './CustomerForm.svelte';
	import Drawer from './Drawer.svelte';
	import EquipmentForm from './EquipmentForm.svelte';
	import Icon from './Icon.svelte';
	import IdSelect from './IdSelect.svelte';
	import LineItemEditor from './LineItemEditor.svelte';
	import Modal from './Modal.svelte';
	import StatusBadge from './StatusBadge.svelte';
	import StatusSelect from './StatusSelect.svelte';
	import WorkOrderPrint from './WorkOrderPrint.svelte';

	let {
		repairId,
		onsaved,
		ondeleted
	}: { repairId: number | null; onsaved: (id: number) => void; ondeleted: () => void } = $props();

	type FormState = Omit<RepairInput, 'client_id'> & { client_id: number | null };

	let loaded = $state<RepairListItem | null>(null);
	let form = $state<FormState>({
		ticket_number: '',
		date_opened: today(),
		user_id_received: session.user?.id ?? null,
		user_id_repaired: null,
		user_id_returned: null,
		client_id: null,
		equipment_id: null,
		status_id: lookupStore.firstStatusId('repair'),
		accessories_included: '',
		device_password: '',
		initial_complaint: '',
		diagnosis: '',
		repair_details: '',
		labor_cost: 0,
		date_repaired: null,
		date_returned: null,
		invoice_number: ''
	});
	let parts = $state<RepairPartDraft[]>([]);
	let error = $state('');
	let saving = $state(false);
	let showPassword = $state(false);

	let customerOptions = $state<{ id: number; label: string }[]>([]);
	let staffOptions = $state<{ id: number; label: string }[]>([]);
	let devices = $state<EquipmentListItem[]>([]);

	let customerDrawer = $state(false);
	let deviceDrawer = $state(false);
	let printData = $state<{ repair: RepairListItem; parts: RepairPart[]; customer: Customer | null; device: EquipmentListItem | null } | null>(null);

	const totals = $derived(repairTotals(parts, form.labor_cost));
	const deviceOptions = $derived(
		devices.map((d) => ({ id: d.id, label: equipmentRepo.equipmentLabel(d) }))
	);
	const statusName = $derived(lookupStore.statuses.find((s) => s.id === form.status_id)?.description ?? null);

	async function loadCustomers() {
		customerOptions = (await customersRepo.listCustomerOptions()).map((c) => ({
			id: c.id,
			label: c.phone ? `${c.full_name} · ${c.phone}` : c.full_name
		}));
	}
	async function loadDevices(clientId: number | null) {
		devices = clientId ? await equipmentRepo.listEquipment({ clientId }) : [];
	}

	onMount(async () => {
		const [, staff] = await Promise.all([loadCustomers(), usersRepo.listUsers()]);
		staffOptions = staff.map((u) => ({ id: u.id, label: u.status === 'Active' ? u.full_name : `${u.full_name} (${tl(u.status)})` }));
		if (repairId) {
			const r = await repo.getRepair(repairId);
			if (!r) return void (error = t('repair.notFound'));
			loaded = r;
			form = { ...r };
			parts = (await repo.getRepairParts(repairId)).map((p) => ({ ...p }));
			await loadDevices(r.client_id);
		}
	});

	async function onCustomer(id: number | null) {
		form.equipment_id = null;
		await loadDevices(id);
		if (devices.length === 1) form.equipment_id = devices[0].id;
	}

	/** Lifecycle helpers: stamp dates/staff when a ticket reaches repaired / returned states. */
	function onStatus(id: number | null) {
		const name = lookupStore.statuses.find((s) => s.id === id)?.description.toLowerCase() ?? '';
		if (name.startsWith('ready') && !form.date_repaired) form.date_repaired = today();
		if (name === 'returned') {
			form.date_returned ||= today();
			form.date_repaired ||= today();
			form.user_id_returned ??= session.user?.id ?? null;
		}
	}

	async function save(e?: SubmitEvent) {
		e?.preventDefault();
		error = '';
		if (!form.client_id) return void (error = t('errors.selectCustomer'));
		if (!form.date_opened) return void (error = t('errors.dateOpenedRequired'));
		if (parts.some((p) => p.part_name.trim() && (Number(p.quantity) < 0 || Number(p.unit_price) < 0)))
			return void (error = t('repair.err.negative'));
		saving = true;
		try {
			const id = await repo.saveRepair(form as RepairInput, parts, repairId ?? undefined);
			ui.toast(repairId ? t('repair.saved') : t('repair.created'));
			onsaved(id);
		} catch (err) {
			error = friendlyDbError(err);
		} finally {
			saving = false;
		}
	}

	async function remove() {
		if (!loaded) return;
		const ok = await ui.confirm({
			title: t('repair.deleteTitle'),
			message: t('repair.deleteMsg', { ticket: loaded.ticket_number }),
			confirmLabel: t('common.delete'),
			danger: true
		});
		if (!ok) return;
		try {
			await repo.deleteRepair(loaded.id);
			ui.toast(t('repair.deleted'));
			ondeleted();
		} catch (err) {
			ui.error(friendlyDbError(err));
		}
	}

	async function openPrint() {
		if (!repairId) return;
		const r = await repo.getRepair(repairId);
		if (!r) return;
		const [p, c, d] = await Promise.all([
			repo.getRepairParts(repairId),
			customersRepo.getCustomer(r.client_id),
			r.equipment_id ? equipmentRepo.getEquipment(r.equipment_id) : Promise.resolve(null)
		]);
		printData = { repair: r, parts: p, customer: c, device: d };
	}

	async function customerCreated(id: number) {
		customerDrawer = false;
		await loadCustomers();
		form.client_id = id;
		await onCustomer(id);
	}
	async function deviceCreated(id: number) {
		deviceDrawer = false;
		await loadDevices(form.client_id);
		form.equipment_id = id;
	}
</script>

<form class="editor card" onsubmit={save}>
	<div class="card-head">
		<div class="grow">
			<div class="row">
				<h2 class="mono">{loaded?.ticket_number ?? t('repair.newTicket')}</h2>
				<StatusBadge status={statusName} />
			</div>
			<div class="muted small">
				{#if loaded}
					{[loaded.client_name, repo.repairEquipmentLabel(loaded)].filter(Boolean).join(' · ')}
				{:else}
					{t('repair.assignedOnSave')}
				{/if}
			</div>
		</div>
		{#if loaded}
			<button type="button" class="btn" onclick={openPrint} title={t('repair.printTitle')}><Icon name="printer" size={14} /> {t('repair.workOrder')}</button>
			<button type="button" class="btn danger" onclick={remove} title={t('repair.deleteTitle')}><Icon name="trash" size={14} /></button>
		{/if}
		<button class="btn primary" disabled={saving}>{saving ? t('repair.saving') : repairId ? t('repair.save') : t('repair.create')}</button>
	</div>

	<div class="body">
		{#if error}<div class="form-error">{error}</div>{/if}

		<div class="form-grid cols-3">
			<div class="form-section">{t('repair.intake')}</div>
			<label class="field span-2">
				<span class="req">{t('common.customer')}</span>
				<div class="row">
					<IdSelect bind:value={form.client_id} options={customerOptions} placeholder={t('common.selectCustomer')} onchange={onCustomer} />
					<button type="button" class="btn sm" onclick={() => (customerDrawer = true)} title={t('repair.newCustomer')}><Icon name="plus" size={13} /></button>
				</div>
			</label>
			<label class="field"><span class="req">{t('repair.dateOpened')}</span><input type="date" bind:value={form.date_opened} required /></label>

			<label class="field span-2">
				<span>{t('common.device')}</span>
				<div class="row">
					<IdSelect bind:value={form.equipment_id} options={deviceOptions} disabled={!form.client_id} placeholder={form.client_id ? (devices.length ? t('repair.selectDevice') : t('repair.noDevices')) : t('repair.selectCustomerFirst')} />
					<button type="button" class="btn sm" disabled={!form.client_id} onclick={() => (deviceDrawer = true)} title={t('repair.newDevice')}><Icon name="plus" size={13} /></button>
				</div>
			</label>
			<label class="field"><span>{t('common.status')}</span><StatusSelect type="repair" bind:value={form.status_id} onchange={onStatus} /></label>

			<label class="field"><span>{t('repair.receivedBy')}</span><IdSelect bind:value={form.user_id_received} options={staffOptions} /></label>
			<label class="field"><span>{t('repair.accessories')}</span><input bind:value={form.accessories_included} placeholder={t('repair.accessoriesPh')} /></label>
			<label class="field">
				<span>{t('repair.devicePassword')}</span>
				<div class="row">
					<input type={showPassword ? 'text' : 'password'} bind:value={form.device_password} autocomplete="off" />
					<button type="button" class="btn sm" onclick={() => (showPassword = !showPassword)}>{showPassword ? t('repair.hide') : t('repair.show')}</button>
				</div>
			</label>
			<label class="field span-all"><span>{t('repair.complaint')}</span><textarea rows="2" bind:value={form.initial_complaint}></textarea></label>

			<div class="form-section">{t('repair.diagRepair')}</div>
			<label class="field"><span>{t('repair.technician')}</span><IdSelect bind:value={form.user_id_repaired} options={staffOptions} placeholder={t('common.unassigned')} /></label>
			<label class="field"><span>{t('repair.dateRepaired')}</span><input type="date" bind:value={form.date_repaired} /></label>
			<div></div>
			<label class="field span-all"><span>{t('repair.diagnosis')}</span><textarea rows="2" bind:value={form.diagnosis}></textarea></label>
			<label class="field span-all"><span>{t('repair.details')}</span><textarea rows="2" bind:value={form.repair_details}></textarea></label>

			<div class="form-section">{t('common.parts')}</div>
			<div class="span-all"><LineItemEditor bind:parts /></div>

			<div class="form-section">{t('repair.costsReturn')}</div>
			<label class="field"><span>{t('repair.laborCost')}</span><input type="number" min="0" step="0.01" bind:value={form.labor_cost} /></label>
			<label class="field"><span>{t('repair.returnedBy')}</span><IdSelect bind:value={form.user_id_returned} options={staffOptions} /></label>
			<label class="field"><span>{t('repair.dateReturned')}</span><input type="date" bind:value={form.date_returned} /></label>
			<label class="field"><span>{t('repair.invoice')}</span><input bind:value={form.invoice_number} /></label>
			<div class="totals span-2">
				<div><span>{t('common.parts')}</span><b>{money(totals.parts_cost)}</b></div>
				<div><span>{t('common.labor')}</span><b>{money(totals.labor_cost)}</b></div>
				<div class="grand"><span>{t('common.total')}</span><b>{money(totals.total_cost)}</b></div>
			</div>
		</div>
	</div>
</form>

<Drawer open={customerDrawer} title={t('repair.newCustomer')} width={460} onclose={() => (customerDrawer = false)}>
	<CustomerForm customer={null} formId="repair-new-customer" onsaved={customerCreated} />
	{#snippet footer()}
		<button class="btn" onclick={() => (customerDrawer = false)}>{t('common.cancel')}</button>
		<button class="btn primary" type="submit" form="repair-new-customer">{t('repair.addCustomer')}</button>
	{/snippet}
</Drawer>

<Drawer open={deviceDrawer} title={t('repair.newDevice')} width={520} onclose={() => (deviceDrawer = false)}>
	<EquipmentForm equipment={null} clientId={form.client_id} lockClient formId="repair-new-device" onsaved={deviceCreated} />
	{#snippet footer()}
		<button class="btn" onclick={() => (deviceDrawer = false)}>{t('common.cancel')}</button>
		<button class="btn primary" type="submit" form="repair-new-device">{t('repair.addDevice')}</button>
	{/snippet}
</Drawer>

{#if printData}
	<Modal open title={t('repair.workOrderTitle', { ticket: printData.repair.ticket_number })} width={820} onclose={() => (printData = null)}>
		<WorkOrderPrint {...printData} />
		{#snippet footer()}
			<button class="btn" onclick={() => (printData = null)}>{t('common.close')}</button>
			<button class="btn primary" onclick={() => window.print()}><Icon name="printer" size={14} /> {t('repair.print')}</button>
		{/snippet}
	</Modal>
{/if}

<style>
	.editor {
		display: flex;
		flex-direction: column;
		min-height: 0;
		height: 100%;
	}
	.body {
		flex: 1;
		overflow: auto;
		padding: 14px 16px 24px;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.totals {
		display: flex;
		justify-content: flex-end;
		gap: 0;
		align-self: end;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		overflow: hidden;
		font-variant-numeric: tabular-nums;
	}
	.totals div {
		flex: 1;
		display: flex;
		flex-direction: column;
		padding: 6px 12px;
		background: var(--surface-2);
		border-left: 1px solid var(--border);
	}
	.totals div:first-child {
		border-left: none;
	}
	.totals span {
		font-size: 11px;
		color: var(--muted);
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}
	.totals b {
		font-size: 15px;
	}
	.totals .grand {
		background: #0f172a;
		color: #fff;
	}
	.totals .grand span {
		color: #94a3b8;
	}
</style>
