<script lang="ts">
	import { onMount } from 'svelte';
	import { customers as customersRepo, fieldJobs as repo, users as usersRepo, friendlyDbError } from '../db/index';
	import { lookupStore } from '../stores/lookups.svelte';
	import { session } from '../stores/session.svelte';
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
			.map((u) => ({ id: u.id, label: `${u.full_name} — ${u.user_type}` }));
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
		lookupStore.jobTypes.map((t) => ({ id: t.id, label: `${t.description} (${money(t.initial_price)})` }))
	);
	const balance = $derived(round2(toNumber(form.total_cost) - toNumber(form.deposit)));

	/** Picking a job type pre-fills its initial price and default status (new jobs only). */
	function onJobType(id: number | null) {
		const jt = lookupStore.jobTypes.find((t) => t.id === id);
		if (!jt || job) return;
		if (!toNumber(form.total_cost)) form.total_cost = jt.initial_price;
		if (jt.status_id) form.status_id = jt.status_id;
	}

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		error = '';
		if (!form.client_id) return void (error = 'Select a customer.');
		if (!form.date_opened) return void (error = 'Date opened is required.');
		if (form.date_closed && form.date_closed < form.date_opened) return void (error = 'Date closed cannot be before date opened.');
		if (toNumber(form.deposit) < 0 || toNumber(form.total_cost) < 0) return void (error = 'Amounts cannot be negative.');
		try {
			onsaved(await repo.saveFieldJob(form as Input<FieldJob>, job?.id));
		} catch (err) {
			error = friendlyDbError(err);
		}
	}
</script>

<form id={formId} class="form-grid" onsubmit={submit}>
	{#if error}<div class="form-error span-all">{error}</div>{/if}
	<label class="field span-all"><span class="req">Customer</span><IdSelect bind:value={form.client_id} options={customerOptions} placeholder="— Select customer —" /></label>
	<label class="field"><span>Job type</span><IdSelect bind:value={form.job_type_id} options={jobTypeOptions} onchange={onJobType} /></label>
	<label class="field"><span>Status</span><StatusSelect type="job" bind:value={form.status_id} allowNone /></label>
	<label class="field span-all"><span>Assigned agent</span><IdSelect bind:value={form.user_id} options={agentOptions} placeholder="— Unassigned —" /></label>
	<label class="field"><span class="req">Date opened</span><input type="date" bind:value={form.date_opened} required /></label>
	<label class="field"><span>Date closed</span><input type="date" bind:value={form.date_closed} /></label>
	<label class="field span-all"><span>Description</span><textarea rows="3" bind:value={form.description}></textarea></label>
	<label class="field span-all"><span>Errand details</span><textarea rows="3" bind:value={form.errand_details} placeholder="Site address, access instructions, items to bring…"></textarea></label>

	<div class="form-section">Billing</div>
	<label class="field"><span>Total cost</span><input type="number" step="0.01" min="0" bind:value={form.total_cost} /></label>
	<label class="field"><span>Deposit</span><input type="number" step="0.01" min="0" bind:value={form.deposit} /></label>
	<div class="span-all balance"><span class="muted">Balance due</span><strong class="tabular">{money(balance)}</strong></div>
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
