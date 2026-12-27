<script lang="ts">
	import { onMount } from 'svelte';
	import { fieldJobs as repo, users as usersRepo, friendlyDbError } from '#lib/db/index.ts';
	import { filters } from '#lib/stores/filters.svelte.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import { t, tl, tn } from '#lib/i18n/index.ts';
	import { money, round2 } from '#lib/utils/costs.ts';
	import { fmtDate } from '#lib/utils/dates.ts';
	import { field } from '#lib/utils/format.ts';
	import type { FieldJobListItem } from '#lib/types/index.ts';
	import DataTable, { type Column } from '#lib/components/DataTable.svelte';
	import Drawer from '#lib/components/Drawer.svelte';
	import FieldJobForm from '#lib/components/FieldJobForm.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import IdSelect from '#lib/components/IdSelect.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import SearchInput from '#lib/components/SearchInput.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import StatusSelect from '#lib/components/StatusSelect.svelte';

	const f = filters.fieldJobs;
	let rows = $state<FieldJobListItem[]>([]);
	let loading = $state(true);
	let agents = $state<{ id: number; label: string }[]>([]);
	let drawer = $state<{ open: boolean; job: FieldJobListItem | null }>({ open: false, job: null });

	const COLUMNS: Column[] = [
		{ key: 'id', label: t('jobs.col.number'), width: '70px' },
		{ key: 'date_opened', label: t('common.opened'), width: '110px' },
		{ key: 'client_name', label: t('common.customer') },
		{ key: 'job_type', label: t('jobs.col.jobType') },
		{ key: 'agent_name', label: t('jobs.col.agent') },
		{ key: 'status', label: t('common.status'), width: '120px' },
		{ key: 'total_cost', label: t('common.total'), align: 'right', width: '90px' },
		{ key: 'deposit', label: t('jobs.col.deposit'), align: 'right', width: '90px' },
		{ key: 'balance', label: t('jobs.col.balance'), align: 'right', width: '90px' }
	];

	onMount(async () => {
		agents = (await usersRepo.listUsers()).map((u) => ({ id: u.id, label: u.full_name }));
	});

	async function load() {
		loading = true;
		rows = await repo.listFieldJobs({ search: f.search, statusId: f.statusId, agentId: f.agentId });
		loading = false;
	}
	$effect(() => {
		void [f.search, f.statusId, f.agentId];
		load();
	});

	const totals = $derived({
		total: round2(rows.reduce((a, r) => a + r.total_cost, 0)),
		deposit: round2(rows.reduce((a, r) => a + r.deposit, 0))
	});

	async function saved() {
		ui.toast(drawer.job ? t('jobs.updated') : t('jobs.created'));
		drawer.open = false;
		await load();
	}
	async function remove() {
		const job = drawer.job;
		if (
			!job ||
			!(await ui.confirm({
				title: t('jobs.deleteTitle'),
				message: t('jobs.deleteMsg', { id: job.id, name: job.client_name }),
				confirmLabel: t('common.delete'),
				danger: true
			}))
		)
			return;
		try {
			await repo.deleteFieldJob(job.id);
			drawer.open = false;
			await load();
		} catch (e) {
			ui.error(friendlyDbError(e));
		}
	}
</script>

<PageHeader title={t('jobs.title')} subtitle={t('jobs.subtitle')}>
	{#snippet actions()}
		<button class="btn primary" onclick={() => (drawer = { open: true, job: null })}><Icon name="plus" size={14} /> {t('jobs.new')}</button>
	{/snippet}
</PageHeader>

<div class="content">
	<div class="toolbar">
		<SearchInput bind:value={f.search} placeholder={t('jobs.searchPh')} width={300} />
		<StatusSelect type="job" bind:value={f.statusId} allowNone placeholder={t('common.allStatuses')} />
		<IdSelect bind:value={f.agentId} options={agents} placeholder={t('jobs.allAgents')} />
		<span class="spacer"></span>
		<span class="muted small tabular">
			{tn('jobs.summary', rows.length, { billed: money(totals.total), outstanding: money(totals.total - totals.deposit) })}
		</span>
	</div>
	<div class="card fill">
		<DataTable columns={COLUMNS} {rows} {loading} selectedId={drawer.open ? drawer.job?.id : null} onselect={(r) => (drawer = { open: true, job: r })} empty={t('jobs.empty')}>
			{#snippet cell(r, c)}
				{#if c.key === 'id'}<span class="mono">#{r.id}</span>
				{:else if c.key === 'date_opened'}{fmtDate(r.date_opened)}
				{:else if c.key === 'client_name'}<strong>{r.client_name}</strong>{#if r.description}<div class="muted small clip">{r.description}</div>{/if}
				{:else if c.key === 'job_type'}{r.job_type ? tl(r.job_type) : '—'}
				{:else if c.key === 'status'}<StatusBadge status={r.status} />
				{:else if c.key === 'total_cost'}{money(r.total_cost)}
				{:else if c.key === 'deposit'}{money(r.deposit)}
				{:else if c.key === 'balance'}<strong>{money(r.total_cost - r.deposit)}</strong>
				{:else}{field(r, c.key)}{/if}
			{/snippet}
		</DataTable>
	</div>
</div>

<Drawer open={drawer.open} title={drawer.job ? t('jobs.editTitle', { id: drawer.job.id }) : t('jobs.new')} subtitle={drawer.job?.client_name} onclose={() => (drawer.open = false)}>
	<FieldJobForm job={drawer.job} formId="job-form" onsaved={saved} />
	{#snippet footer()}
		{#if drawer.job}<button class="btn danger" onclick={remove}><Icon name="trash" size={13} /> {t('common.delete')}</button><span class="spacer"></span>{/if}
		<button class="btn" onclick={() => (drawer.open = false)}>{t('common.cancel')}</button>
		<button class="btn primary" type="submit" form="job-form">{t('jobs.save')}</button>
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
	.clip {
		max-width: 360px;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
</style>
