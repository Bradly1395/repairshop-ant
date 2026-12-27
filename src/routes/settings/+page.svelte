<script lang="ts">
	import { lookups as repo, SYSTEM_VALUES, friendlyDbError } from '#lib/db/index.ts';
	import { lookupStore } from '#lib/stores/lookups.svelte.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import { getLocale, t, tl } from '#lib/i18n/index.ts';
	import { money } from '#lib/utils/costs.ts';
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
		{ value: 'statuses', label: t('settings.tab.statuses') },
		{ value: 'user_types', label: t('settings.tab.userTypes') },
		{ value: 'equipment_types', label: t('settings.tab.equipmentTypes') },
		{ value: 'job_types', label: t('settings.tab.jobTypes') }
	];
	const SCOPE_LABEL: Record<StatusType, string> = {
		user: t('settings.scope.user'),
		repair: t('settings.scope.repair'),
		equipment: t('settings.scope.equipment'),
		job: t('settings.scope.job')
	};

	const refresh = () => lookupStore.load();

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
		if (!jtEdit || !jtEdit.description.trim()) return ui.error(t('settings.err.description'));
		try {
			await repo.saveJobType(jtEdit, jtEdit.id ?? undefined);
			ui.toast(t('settings.jtSaved'));
			jtEdit = null;
			await Promise.all([loadJobTypes(), refresh()]);
		} catch (e) {
			ui.error(friendlyDbError(e));
		}
	}
	async function deleteJobType(jt: JobTypeListItem) {
		const label = tl(jt.description);
		const used = await repo.usageCount('job_types', jt.id);
		if (used) return ui.error(t('settings.jtInUse', { name: label, count: used }));
		if (
			!(await ui.confirm({
				title: t('settings.jtDeleteTitle'),
				message: t('lookup.deleteMsg', { name: label }),
				confirmLabel: t('common.delete'),
				danger: true
			}))
		)
			return;
		try {
			await repo.deleteJobType(jt.id);
			await Promise.all([loadJobTypes(), refresh()]);
		} catch (e) {
			ui.error(friendlyDbError(e));
		}
	}
</script>

<AdminGuard>
	<PageHeader title={t('settings.title')} subtitle={t('settings.subtitle')} />

	<div class="content">
		<div class="toolbar"><FilterPills options={TABS} bind:value={tab} /></div>

		<div class="card">
			{#if tab === 'statuses'}
				<div class="card-head">
					<h3 class="grow">{t('settings.tab.statuses')}</h3>
					<FilterPills options={STATUS_TYPES.map((s) => ({ value: s, label: SCOPE_LABEL[s], count: lookupStore.statusesFor(s).length }))} bind:value={scope} />
				</div>
				<p class="muted small hint">
					{t('settings.statusesHint')}{#if getLocale() !== 'en'} {t('settings.storedInEnglish')}{/if}
				</p>
				{#key scope}
					<LookupEditor
						noun={t('settings.noun.status')}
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
				<div class="card-head"><h3>{t('settings.userTypesTitle')}</h3></div>
				{#if getLocale() !== 'en'}<p class="muted small hint">{t('settings.storedInEnglish')}</p>{/if}
				<LookupEditor
					noun={t('settings.noun.userType')}
					rows={lookupStore.userTypes}
					protectedNames={SYSTEM_VALUES.userTypes}
					create={(d) => repo.createSimple('user_types', d)}
					update={(id, d) => repo.updateSimple('user_types', id, d)}
					remove={(id) => repo.deleteSimple('user_types', id)}
					usage={(id) => repo.usageCount('user_types', id)}
					onchanged={refresh}
				/>
			{:else if tab === 'equipment_types'}
				<div class="card-head"><h3>{t('settings.equipmentTypesTitle')}</h3></div>
				{#if getLocale() !== 'en'}<p class="muted small hint">{t('settings.storedInEnglish')}</p>{/if}
				<LookupEditor
					noun={t('settings.noun.equipmentType')}
					rows={lookupStore.equipmentTypes}
					create={(d) => repo.createSimple('equipment_types', d)}
					update={(id, d) => repo.updateSimple('equipment_types', id, d)}
					remove={(id) => repo.deleteSimple('equipment_types', id)}
					usage={(id) => repo.usageCount('equipment_types', id)}
					onchanged={refresh}
				/>
			{:else}
				<div class="card-head">
					<h3 class="grow">{t('settings.jobTypesTitle')}</h3>
					<button class="btn sm" onclick={() => (jtEdit = { id: null, description: '', initial_price: 0, status_id: lookupStore.firstStatusId('job') })}><Icon name="plus" size={13} /> {t('settings.addJobType')}</button>
				</div>
				<p class="muted small hint">
					{t('settings.jobTypesHint')}{#if getLocale() !== 'en'} {t('settings.storedInEnglish')}{/if}
				</p>
				<table class="data">
					<thead><tr><th>{t('common.description')}</th><th class="num" style="width:140px">{t('settings.col.initialPrice')}</th><th style="width:200px">{t('settings.col.defaultStatus')}</th><th style="width:150px"></th></tr></thead>
					<tbody>
						{#if jtEdit && jtEdit.id === null}
							{@render editRow()}
						{/if}
						{#each jobTypes as jt (jt.id)}
							{#if jtEdit?.id === jt.id}
								{@render editRow()}
							{:else}
								{@const shown = tl(jt.description)}
								<tr>
									<td>{shown}{#if shown !== jt.description}<span class="muted small"> ({jt.description})</span>{/if}</td>
									<td class="num">{money(jt.initial_price)}</td>
									<td><StatusBadge status={jt.status} /></td>
									<td class="num">
										<button class="icon-btn" title={t('common.edit')} onclick={() => (jtEdit = { id: jt.id, description: jt.description, initial_price: jt.initial_price, status_id: jt.status_id })}><Icon name="edit" size={14} /></button>
										<button class="icon-btn" title={t('common.delete')} onclick={() => deleteJobType(jt)}><Icon name="trash" size={14} /></button>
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
			<td><input bind:value={jtEdit.description} placeholder={t('settings.jtPh')} /></td>
			<td><input type="number" min="0" step="0.01" bind:value={jtEdit.initial_price} /></td>
			<td><StatusSelect type="job" bind:value={jtEdit.status_id} allowNone /></td>
			<td class="num">
				<button class="btn sm primary" onclick={saveJobType}>{t('common.save')}</button>
				<button class="btn sm ghost" onclick={() => (jtEdit = null)}>{t('common.cancel')}</button>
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
