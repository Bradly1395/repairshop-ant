<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import { repairs as repo, users as usersRepo } from '#lib/db/index.ts';
	import { filters } from '#lib/stores/filters.svelte.ts';
	import { t, tn } from '#lib/i18n/index.ts';
	import { money } from '#lib/utils/costs.ts';
	import { fmtDate } from '#lib/utils/dates.ts';
	import type { RepairListItem } from '#lib/types/index.ts';
	import Icon from '#lib/components/Icon.svelte';
	import IdSelect from '#lib/components/IdSelect.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import RepairEditor from '#lib/components/RepairEditor.svelte';
	import SearchInput from '#lib/components/SearchInput.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import StatusSelect from '#lib/components/StatusSelect.svelte';

	const f = filters.repairs;
	let rows = $state<RepairListItem[]>([]);
	let loading = $state(true);
	let techs = $state<{ id: number; label: string }[]>([]);

	/** `?id=123` opens a ticket, `?id=new` starts intake. Keeps deep links from other views working. */
	const param = $derived(page.url.searchParams.get('id'));
	const selectedId = $derived(param && param !== 'new' ? Number(param) : null);
	const creating = $derived(param === 'new');

	onMount(async () => {
		techs = (await usersRepo.listUsers()).map((u) => ({ id: u.id, label: u.full_name }));
	});

	async function load() {
		loading = true;
		rows = await repo.listRepairs({ search: f.search, statusId: f.statusId, openOnly: f.openOnly, technicianId: f.technicianId });
		loading = false;
	}
	$effect(() => {
		void [f.search, f.statusId, f.openOnly, f.technicianId];
		load();
	});

	function open(id: number | 'new' | null) {
		goto(id === null ? '/repairs' : `/repairs?id=${id}`);
	}
	async function saved(id: number) {
		await load();
		open(id);
	}
	async function deleted() {
		await load();
		open(null);
	}
</script>

<PageHeader title={t('repairs.title')} subtitle={t('repairs.subtitle')}>
	{#snippet actions()}
		<button class="btn primary" onclick={() => open('new')}><Icon name="plus" size={14} /> {t('repairs.new')}</button>
	{/snippet}
</PageHeader>

<div class="split">
	<section class="queue">
		<div class="filters">
			<SearchInput bind:value={f.search} placeholder={t('repairs.searchPh')} width={9999} />
			<div class="row">
				<StatusSelect type="repair" bind:value={f.statusId} allowNone placeholder={t('common.allStatuses')} />
				<IdSelect bind:value={f.technicianId} options={techs} placeholder={t('repairs.anyTech')} />
			</div>
			<label class="row small"><input type="checkbox" bind:checked={f.openOnly} /> {t('repairs.hideClosed')}</label>
		</div>

		<div class="card list">
			{#each rows as r (r.id)}
				<button class="ticket" class:selected={r.id === selectedId} onclick={() => open(r.id)}>
					<div class="row">
						<span class="mono strong">{r.ticket_number}</span>
						<span class="spacer"></span>
						<StatusBadge status={r.status} />
					</div>
					<div class="row">
						<span class="strong clip">{r.client_name}</span>
						<span class="spacer"></span>
						<span class="tabular">{money(r.total_cost)}</span>
					</div>
					<div class="row muted small">
						<span class="clip">{repo.repairEquipmentLabel(r) || t('repairs.noDevice')}</span>
						<span class="spacer"></span>
						<span class="tabular">{fmtDate(r.date_opened)}</span>
					</div>
					{#if r.repaired_by}<div class="muted small">{t('repairs.tech', { name: r.repaired_by })}</div>{/if}
				</button>
			{:else}
				<div class="empty">{loading ? t('common.loading') : t('repairs.empty')}</div>
			{/each}
		</div>
		<div class="muted small tabular">{tn('repairs.count', rows.length)}</div>
	</section>

	<section class="detail">
		{#if creating || selectedId}
			{#key param}
				<RepairEditor repairId={selectedId} onsaved={saved} ondeleted={deleted} />
			{/key}
		{:else}
			<div class="card empty placeholder">
				<Icon name="wrench" size={28} />
				<p>{t('repairs.placeholder')}</p>
				<button class="btn primary" onclick={() => open('new')}><Icon name="plus" size={14} /> {t('repairs.new')}</button>
			</div>
		{/if}
	</section>
</div>

<style>
	.split {
		flex: 1;
		min-height: 0;
		display: grid;
		grid-template-columns: 360px 1fr;
		gap: 16px;
		padding: 16px 20px;
	}
	.queue {
		display: flex;
		flex-direction: column;
		gap: 10px;
		min-height: 0;
	}
	.filters {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.filters :global(.search) {
		width: 100% !important;
	}
	.list {
		flex: 1;
		overflow: auto;
		min-height: 0;
	}
	.ticket {
		display: flex;
		flex-direction: column;
		gap: 3px;
		width: 100%;
		text-align: left;
		font: inherit;
		color: inherit;
		background: none;
		border: none;
		border-bottom: 1px solid var(--border);
		padding: 9px 12px;
		cursor: pointer;
	}
	.ticket:hover {
		background: var(--surface-2);
	}
	.ticket.selected {
		background: #f0fdfa;
		box-shadow: inset 3px 0 0 var(--accent);
	}
	.strong {
		font-weight: 600;
	}
	.clip {
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		max-width: 220px;
	}
	.detail {
		min-height: 0;
		min-width: 0;
	}
	.placeholder {
		height: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 8px;
	}
</style>
