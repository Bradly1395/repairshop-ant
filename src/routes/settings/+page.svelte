<script lang="ts">
	import { lookups as repo, SYSTEM_VALUES, friendlyDbError } from '#lib/db/index.ts';
	import { lookupStore } from '#lib/stores/lookups.svelte.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import { money } from '#lib/utils/costs.ts';
	import { isTauri } from '#lib/platform.ts';
	import { STATUS_TYPES, type JobTypeListItem, type StatusType } from '#lib/types/index.ts';
	import AdminGuard from '#lib/components/AdminGuard.svelte';
	import FilterPills from '#lib/components/FilterPills.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import LookupEditor from '#lib/components/LookupEditor.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import StatusSelect from '#lib/components/StatusSelect.svelte';

	type Tab = 'user_types' | 'equipment_types' | 'job_types' | 'statuses';
	let tab = $state<Tab>('statuses');
	let scope = $state<StatusType>('repair');

	const TABS: { value: Tab; label: string }[] = [
		{ value: 'statuses', label: 'Statuses' },
		{ value: 'user_types', label: 'User Types' },
		{ value: 'equipment_types', label: 'Equipment Types' },
		{ value: 'job_types', label: 'Job Types' }
	];
	const SCOPE_LABEL: Record<StatusType, string> = { user: 'Users', repair: 'Repairs', equipment: 'Equipment', job: 'Field Jobs' };

	const refresh = () => lookupStore.load();
	const browserMode = !isTauri();

	async function downloadBackup() {
		try {
			const { downloadBrowserBackup } = await import('#lib/db/browser-client.ts');
			await downloadBrowserBackup();
		} catch (e) {
			ui.error(friendlyDbError(e));
		}
	}

	// ── Job types (extra columns, so edited inline here) ──
	let jobTypes = $state<JobTypeListItem[]>([]);
	let jtEdit = $state<{ id: number | null; description: string; initial_price: number; status_id: number | null } | null>(null);

	async function loadJobTypes() {
		jobTypes = await repo.listJobTypes();
	}
	$effect(() => {
		if (tab === 'job_types') loadJobTypes();
	});

	async function saveJobType() {
		if (!jtEdit || !jtEdit.description.trim()) return ui.error('Description is required.');
		try {
			await repo.saveJobType(jtEdit, jtEdit.id ?? undefined);
			ui.toast('Job type saved.');
			jtEdit = null;
			await Promise.all([loadJobTypes(), refresh()]);
		} catch (e) {
			ui.error(friendlyDbError(e));
		}
	}
	async function deleteJobType(jt: JobTypeListItem) {
		const used = await repo.usageCount('job_types', jt.id);
		if (used) return ui.error(`"${jt.description}" is used by ${used} field job(s).`);
		if (!(await ui.confirm({ title: 'Delete job type', message: `Delete "${jt.description}"?`, confirmLabel: 'Delete', danger: true }))) return;
		try {
			await repo.deleteJobType(jt.id);
			await Promise.all([loadJobTypes(), refresh()]);
		} catch (e) {
			ui.error(friendlyDbError(e));
		}
	}
</script>

<AdminGuard>
	<PageHeader title="Database Lookups & Settings" subtitle="Reference values used across the shop" />

	<div class="content">
		{#if browserMode}
			<div class="card">
				<div class="card-head">
					<h3 class="grow">Browser storage</h3>
					<button class="btn sm" onclick={downloadBackup}>Download database backup</button>
				</div>
				<p class="muted small hint" style="border:none">
					You're running RepairDesk in a web browser. Data is kept in this browser's IndexedDB on this
					computer only. Clearing site data removes it. Backups are standard SQLite files.
				</p>
			</div>
		{/if}

		<div class="toolbar"><FilterPills options={TABS} bind:value={tab} /></div>

		<div class="card">
			{#if tab === 'statuses'}
				<div class="card-head">
					<h3 class="grow">Statuses</h3>
					<FilterPills options={STATUS_TYPES.map((s) => ({ value: s, label: SCOPE_LABEL[s], count: lookupStore.statusesFor(s).length }))} bind:value={scope} />
				</div>
				<p class="muted small hint">Each status belongs to one scope (<code>status_type</code>). Dropdowns only ever offer statuses of the matching scope, and the database rejects mismatches.</p>
				{#key scope}
					<LookupEditor
						noun="Status"
						asStatus
						rows={lookupStore.statusesFor(scope)}
						protectedNames={SYSTEM_VALUES.statuses[scope]}
						create={(d) => repo.createStatus(scope, d)}
						update={repo.updateStatus}
						remove={repo.deleteStatus}
						usage={(id) => repo.usageCount('statuses', id)}
						onchanged={refresh}
					/>
				{/key}
			{:else if tab === 'user_types'}
				<div class="card-head"><h3>User types (roles)</h3></div>
				<LookupEditor
					noun="User type"
					rows={lookupStore.userTypes}
					protectedNames={SYSTEM_VALUES.userTypes}
					create={(d) => repo.createSimple('user_types', d)}
					update={(id, d) => repo.updateSimple('user_types', id, d)}
					remove={(id) => repo.deleteSimple('user_types', id)}
					usage={(id) => repo.usageCount('user_types', id)}
					onchanged={refresh}
				/>
			{:else if tab === 'equipment_types'}
				<div class="card-head"><h3>Equipment types</h3></div>
				<LookupEditor
					noun="Equipment type"
					rows={lookupStore.equipmentTypes}
					create={(d) => repo.createSimple('equipment_types', d)}
					update={(id, d) => repo.updateSimple('equipment_types', id, d)}
					remove={(id) => repo.deleteSimple('equipment_types', id)}
					usage={(id) => repo.usageCount('equipment_types', id)}
					onchanged={refresh}
				/>
			{:else}
				<div class="card-head">
					<h3 class="grow">Job types</h3>
					<button class="btn sm" onclick={() => (jtEdit = { id: null, description: '', initial_price: 0, status_id: lookupStore.firstStatusId('job') })}><Icon name="plus" size={13} /> Add job type</button>
				</div>
				<p class="muted small hint">Initial price and default status are pre-filled when a new field job of this type is created.</p>
				<table class="data">
					<thead><tr><th>Description</th><th class="num" style="width:140px">Initial price</th><th style="width:200px">Default status</th><th style="width:150px"></th></tr></thead>
					<tbody>
						{#if jtEdit && jtEdit.id === null}
							{@render editRow()}
						{/if}
						{#each jobTypes as jt (jt.id)}
							{#if jtEdit?.id === jt.id}
								{@render editRow()}
							{:else}
								<tr>
									<td>{jt.description}</td>
									<td class="num">{money(jt.initial_price)}</td>
									<td><StatusBadge status={jt.status} /></td>
									<td class="num">
										<button class="icon-btn" title="Edit" onclick={() => (jtEdit = { id: jt.id, description: jt.description, initial_price: jt.initial_price, status_id: jt.status_id })}><Icon name="edit" size={14} /></button>
										<button class="icon-btn" title="Delete" onclick={() => deleteJobType(jt)}><Icon name="trash" size={14} /></button>
									</td>
								</tr>
							{/if}
						{/each}
					</tbody>
				</table>
			{/if}
		</div>
	</div>
</AdminGuard>

{#snippet editRow()}
	{#if jtEdit}
		<tr class="editing">
			<td><input bind:value={jtEdit.description} placeholder="Job type description" /></td>
			<td><input type="number" min="0" step="0.01" bind:value={jtEdit.initial_price} /></td>
			<td><StatusSelect type="job" bind:value={jtEdit.status_id} allowNone /></td>
			<td class="num">
				<button class="btn sm primary" onclick={saveJobType}>Save</button>
				<button class="btn sm ghost" onclick={() => (jtEdit = null)}>Cancel</button>
			</td>
		</tr>
	{/if}
{/snippet}

<style>
	.content {
		flex: 1;
		min-height: 0;
		overflow: auto;
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: 16px 20px;
		max-width: 980px;
	}
	.hint {
		margin: 0;
		padding: 8px 14px;
		border-bottom: 1px solid var(--border);
	}
	tr.editing td {
		background: #f0fdfa;
	}
</style>
