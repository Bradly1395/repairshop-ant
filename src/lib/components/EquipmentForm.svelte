<script lang="ts">
	import { onMount } from 'svelte';
	import { customers as customersRepo, equipment as repo, friendlyDbError } from '../db/index';
	import { lookupStore } from '../stores/lookups.svelte';
	import { t, tl } from '../i18n';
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

	const typeOptions = $derived(lookupStore.equipmentTypes.map((x) => ({ id: x.id, label: tl(x.description) })));

	async function submit(ev: SubmitEvent) {
		ev.preventDefault();
		error = '';
		if (!form.client_id) return void (error = t('eqForm.err.owner'));
		if (!form.make?.trim() && !form.model?.trim()) return void (error = t('eqForm.err.makeModel'));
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
		<span class="req">{t('eqForm.owner')}</span>
		<IdSelect bind:value={form.client_id} options={customerOptions} disabled={lockClient} placeholder={t('common.selectCustomer')} />
	</label>
	<label class="field"><span>{t('common.type')}</span><IdSelect bind:value={form.type_id} options={typeOptions} /></label>
	<label class="field"><span>{t('common.status')}</span><StatusSelect type="equipment" bind:value={form.status_id} allowNone /></label>
	<label class="field"><span>{t('eqForm.make')}</span><input bind:value={form.make} placeholder={t('eqForm.makePh')} /></label>
	<label class="field"><span>{t('eqForm.model')}</span><input bind:value={form.model} /></label>
	<label class="field span-all"><span>{t('eqForm.serial')}</span><input class="mono" bind:value={form.serial_number} /></label>

	<div class="form-section">{t('eqForm.specs')}</div>
	<label class="field"><span>{t('eqForm.cpu')}</span><input bind:value={form.cpu} /></label>
	<label class="field"><span>{t('eqForm.ram')}</span><input bind:value={form.ram} placeholder={t('eqForm.ramPh')} /></label>
	<label class="field span-all"><span>{t('eqForm.drive')}</span><input bind:value={form.drive} placeholder={t('eqForm.drivePh')} /></label>
	<label class="field span-all"><span>{t('eqForm.notes')}</span><textarea rows="3" bind:value={form.condition_notes} placeholder={t('eqForm.notesPh')}></textarea></label>
</form>
