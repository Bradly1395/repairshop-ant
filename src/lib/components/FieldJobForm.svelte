<script lang="ts">
	import { onMount } from 'svelte';
	import { customers as customersRepo, fieldJobs as repo, users as usersRepo, friendlyDbError } from '../db/index';
	import { lookupStore } from '../stores/lookups.svelte';
	import { session } from '../stores/session.svelte';
	import { t, tl } from '../i18n';
	import { money, round2, toNumber } from '../utils/costs';
	import { today } from '../utils/dates';
	import type { FieldJob, Input } from '../types';
	import IdSelect from './IdSelect.svelte';
	import StatusSelect from './StatusSelect.svelte';

	type FormState = Omit<Input<FieldJob>, 'client_id'> & { client_id: number | null };

	let { job, formId, onsaved }: { job: FieldJob | null; formId: string; onsaved: (id: number) => void } = $props();

	let customerOptions = $state<{ id: number; label: string }[]>([]);
	let agentOptions = $state<{ id: number; label: string }[]>([]);
	onMount(async () => {
		const [cs, us] = await Promise.all([customersRepo.listCustomerOptions(), usersRepo.listAssignableUsers()]);
		customerOptions = cs.map((c) => ({ id: c.id, label: c.full_name }));
		// Field agents first, then everyone else who is active.
		agentOptions = us
			.sort((a, b) => Number(b.user_type === 'Field Agent') - Number(a.user_type === 'Field Agent'))
			.map((u) => ({ id: u.id, label: `${u.full_name} — ${tl(u.user_type)}` }));
	});

	const blank = (): FormState => ({
		user_id: session.user?.user_type === 'Field Agent' ? session.user.id : null,
		client_id: null,
		job_type_id: null,
		date_opened: today(),
		date_closed: null,
		description: '',
		total_cost: 0,
		status_id: lookupStore.firstStatusId('job'),
		errand_details: '',
		deposit: 0
	});

	let form = $state<FormState>(blank());
	let error = $state('');
	$effect.pre(() => {
		const j = job;
		form = j ? { ...j } : blank();
		error = '';
	});

	const jobTypeOptions = $derived(
		lookupStore.jobTypes.map((jt) => ({ id: jt.id, label: `${tl(jt.description)} (${money(jt.initial_price)})` }))
	);
	const balance = $derived(round2(toNumber(form.total_cost) - toNumber(form.deposit)));

	/** Picking a job type pre-fills its initial price and default status (new jobs only). */
	function onJobType(id: number | null) {
		const jt = lookupStore.jobTypes.find((x) => x.id === id);
		if (!jt || job) return;
		if (!toNumber(form.total_cost)) form.total_cost = jt.initial_price;
		if (jt.status_id) form.status_id = jt.status_id;
	}

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		error = '';
		if (!form.client_id) return void (error = t('errors.selectCustomer'));
		if (!form.date_opened) return void (error = t('errors.dateOpenedRequired'));
		if (form.date_closed && form.date_closed < form.date_opened) return void (error = t('jobForm.err.dateOrder'));
		if (toNumber(form.deposit) < 0 || toNumber(form.total_cost) < 0) return void (error = t('jobForm.err.negative'));
		try {
			onsaved(await repo.saveFieldJob(form as Input<FieldJob>, job?.id));
		} catch (err) {
			error = friendlyDbError(err);
		}
	}
</script>

<form id={formId} class="form-grid" onsubmit={submit}>
	{#if error}<div class="form-error span-all">{error}</div>{/if}
	<label class="field span-all"><span class="req">{t('common.customer')}</span><IdSelect bind:value={form.client_id} options={customerOptions} placeholder={t('common.selectCustomer')} /></label>
	<label class="field"><span>{t('jobForm.jobType')}</span><IdSelect bind:value={form.job_type_id} options={jobTypeOptions} onchange={onJobType} /></label>
	<label class="field"><span>{t('common.status')}</span><StatusSelect type="job" bind:value={form.status_id} allowNone /></label>
	<label class="field span-all"><span>{t('jobForm.agent')}</span><IdSelect bind:value={form.user_id} options={agentOptions} placeholder={t('common.unassigned')} /></label>
	<label class="field"><span class="req">{t('jobForm.dateOpened')}</span><input type="date" bind:value={form.date_opened} required /></label>
	<label class="field"><span>{t('jobForm.dateClosed')}</span><input type="date" bind:value={form.date_closed} /></label>
	<label class="field span-all"><span>{t('common.description')}</span><textarea rows="3" bind:value={form.description}></textarea></label>
	<label class="field span-all"><span>{t('jobForm.errand')}</span><textarea rows="3" bind:value={form.errand_details} placeholder={t('jobForm.errandPh')}></textarea></label>

	<div class="form-section">{t('jobForm.billing')}</div>
	<label class="field"><span>{t('jobForm.totalCost')}</span><input type="number" step="0.01" min="0" bind:value={form.total_cost} /></label>
	<label class="field"><span>{t('jobForm.deposit')}</span><input type="number" step="0.01" min="0" bind:value={form.deposit} /></label>
	<div class="span-all balance"><span class="muted">{t('jobForm.balance')}</span><strong class="tabular">{money(balance)}</strong></div>
</form>

<style>
	.balance {
		display: flex;
		justify-content: space-between;
		padding: 8px 10px;
		background: var(--surface-2);
		border: 1px solid var(--border);
		border-radius: var(--radius);
		font-size: 14px;
	}
</style>
