<script lang="ts">
	import { customers as repo, friendlyDbError } from '../db/index';
	import type { Customer, Input } from '../types';

	let {
		customer,
		formId,
		onsaved
	}: { customer: Customer | null; formId: string; onsaved: (id: number) => void } = $props();

	const blank = (): Input<Customer> => ({ full_name: '', address: '', phone: '', email: '', contact_person: '' });
	let form = $state<Input<Customer>>(blank());
	let error = $state('');

	$effect.pre(() => {
		const c = customer;
		form = c
			? { full_name: c.full_name, address: c.address ?? '', phone: c.phone ?? '', email: c.email ?? '', contact_person: c.contact_person ?? '' }
			: blank();
		error = '';
	});

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		error = '';
		if (!form.full_name.trim()) return void (error = 'Customer name is required.');
		if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) return void (error = 'Email address looks invalid.');
		try {
			onsaved(await repo.saveCustomer(form, customer?.id));
		} catch (err) {
			error = friendlyDbError(err);
		}
	}
</script>

<form id={formId} class="form-grid" onsubmit={submit}>
	{#if error}<div class="form-error span-all">{error}</div>{/if}
	<label class="field span-all"><span class="req">Customer / company name</span><input bind:value={form.full_name} required /></label>
	<label class="field"><span>Phone</span><input bind:value={form.phone} /></label>
	<label class="field"><span>Email</span><input type="email" bind:value={form.email} /></label>
	<label class="field span-all"><span>Contact person</span><input bind:value={form.contact_person} /></label>
	<label class="field span-all"><span>Address</span><textarea rows="2" bind:value={form.address}></textarea></label>
</form>
