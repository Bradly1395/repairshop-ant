<script lang="ts">
	import { onMount } from 'svelte';
	import { customers as customersRepo, equipment as repo, friendlyDbError } from '../db/index';
	import { lookupStore } from '../stores/lookups.svelte';
	import type { Equipment, Input } from '../types';
	import IdSelect from './IdSelect.svelte';
	import StatusSelect from './StatusSelect.svelte';

	type FormState = Omit<Input<Equipment>, 'client_id'> & { client_id: number | null };

	let {
		equipment,
		clientId = null,
		lockClient = false,
		formId,
		onsaved
	}: {
		equipment: Equipment | null;
		/** Pre-selected owner for new devices. */
		clientId?: number | null;
		lockClient?: boolean;
		formId: string;
		onsaved: (id: number) => void;
	} = $props();

	let customerOptions = $state<{ id: number; label: string }[]>([]);
	onMount(async () => {
		customerOptions = (await customersRepo.listCustomerOptions()).map((c) => ({ id: c.id, label: c.full_name }));
	});

	const blank = (): FormState => ({
		client_id: clientId,
		type_id: null,
		make: '',
		model: '',
		serial_number: '',
		cpu: '',
		ram: '',
		drive: '',
		condition_notes: '',
		status_id: lookupStore.firstStatusId('equipment')
	});

	let form = $state<FormState>(blank());
	let error = $state('');

	$effect.pre(() => {
		const e = equipment;
		form = e ? { ...e } : blank();
		error = '';
	});

	const typeOptions = $derived(lookupStore.equipmentTypes.map((t) => ({ id: t.id, label: t.description })));

	async function submit(ev: SubmitEvent) {
		ev.preventDefault();
		error = '';
		if (!form.client_id) return void (error = 'Select the customer who owns this device.');
		if (!form.make?.trim() && !form.model?.trim()) return void (error = 'Enter at least a make or model.');
		try {
			onsaved(await repo.saveEquipment(form as Input<Equipment>, equipment?.id));
		} catch (err) {
			error = friendlyDbError(err);
		}
	}
</script>

<form id={formId} class="form-grid" onsubmit={submit}>
	{#if error}<div class="form-error span-all">{error}</div>{/if}
	<label class="field span-all">
		<span class="req">Owner (customer)</span>
		<IdSelect bind:value={form.client_id} options={customerOptions} disabled={lockClient} placeholder="— Select customer —" />
	</label>
	<label class="field"><span>Type</span><IdSelect bind:value={form.type_id} options={typeOptions} /></label>
	<label class="field"><span>Status</span><StatusSelect type="equipment" bind:value={form.status_id} allowNone /></label>
	<label class="field"><span>Make</span><input bind:value={form.make} placeholder="Dell, HP, Lenovo…" /></label>
	<label class="field"><span>Model</span><input bind:value={form.model} /></label>
	<label class="field span-all"><span>Serial number</span><input class="mono" bind:value={form.serial_number} /></label>

	<div class="form-section">Specifications</div>
	<label class="field"><span>CPU</span><input bind:value={form.cpu} /></label>
	<label class="field"><span>RAM</span><input bind:value={form.ram} placeholder="16 GB DDR4" /></label>
	<label class="field span-all"><span>Drive</span><input bind:value={form.drive} placeholder="512 GB NVMe SSD" /></label>
	<label class="field span-all"><span>Condition notes</span><textarea rows="3" bind:value={form.condition_notes} placeholder="Scratches, missing keys, cracked hinge…"></textarea></label>
</form>
