<script lang="ts">
	import { users as usersRepo } from '#lib/db/index.ts';
	import { filters, type UserRoleFilter } from '#lib/stores/filters.svelte.ts';
	import { lookupStore } from '#lib/stores/lookups.svelte.ts';
	import { session } from '#lib/stores/session.svelte.ts';
	import { field } from '#lib/utils/format.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import { t, tl } from '#lib/i18n/index.ts';
	import { fmtDate } from '#lib/utils/dates.ts';
	import type { SafeUser } from '#lib/types/index.ts';
	import AdminGuard from '#lib/components/AdminGuard.svelte';
	import Avatar from '#lib/components/Avatar.svelte';
	import DataTable, { type Column } from '#lib/components/DataTable.svelte';
	import Drawer from '#lib/components/Drawer.svelte';
	import FilterPills from '#lib/components/FilterPills.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import PasswordResetForm from '#lib/components/PasswordResetForm.svelte';
	import SearchInput from '#lib/components/SearchInput.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import UserForm from '#lib/components/UserForm.svelte';

	const f = filters.users;

	let all = $state<SafeUser[]>([]);
	let loading = $state(true);
	let drawerOpen = $state(false);
	let editing = $state<SafeUser | null>(null);

	/** Role pills map onto `user_types.description`. */
	const ROLE_PILLS: { value: UserRoleFilter; label: string }[] = [
		{ value: 'all', label: t('users.filter.all') },
		{ value: 'Admin', label: t('users.filter.admin') },
		{ value: 'Technician', label: t('users.filter.tech') },
		{ value: 'Reception', label: t('users.filter.reception') },
		{ value: 'Field Agent', label: t('users.filter.field') }
	];

	const COLUMNS: Column[] = [
		{ key: 'full_name', label: t('users.col.member') },
		{ key: 'user_name', label: t('users.col.userName'), width: '140px' },
		{ key: 'user_type', label: t('users.col.role'), width: '130px' },
		{ key: 'status', label: t('common.status'), width: '110px' },
		{ key: 'email', label: t('common.email') },
		{ key: 'phone', label: t('common.phone'), width: '140px' },
		{ key: 'created_at', label: t('common.created'), width: '120px' }
	];

	async function load() {
		loading = true;
		all = await usersRepo.listUsers({ search: f.search });
		loading = false;
	}

	$effect(() => {
		void f.search;
		load();
	});

	const pills = $derived(
		ROLE_PILLS.map((p) => ({
			...p,
			count: p.value === 'all' ? all.length : all.filter((u) => u.user_type === p.value).length
		}))
	);
	const rows = $derived(f.role === 'all' ? all : all.filter((u) => u.user_type === f.role));

	function openNew() {
		editing = null;
		drawerOpen = true;
	}
	function openEdit(u: SafeUser) {
		editing = u;
		drawerOpen = true;
	}
	async function saved(id: number) {
		ui.toast(editing ? t('users.updated') : t('users.created'));
		await load();
		editing = all.find((u) => u.id === id) ?? null;
		if (!editing) drawerOpen = false;
	}
</script>

<AdminGuard>
	<PageHeader title={t('users.title')} subtitle={t('users.subtitle')}>
		{#snippet actions()}
			<button class="btn primary" onclick={openNew}><Icon name="plus" size={14} /> {t('users.new')}</button>
		{/snippet}
	</PageHeader>

	<div class="content">
		<div class="toolbar">
			<FilterPills options={pills} bind:value={f.role} />
			<span class="spacer"></span>
			<SearchInput bind:value={f.search} placeholder={t('users.searchPh')} width={300} />
		</div>

		<div class="card table-card">
			<DataTable columns={COLUMNS} {rows} {loading} selectedId={drawerOpen ? editing?.id : null} onselect={openEdit} empty={t('users.empty')}>
				{#snippet cell(u, c)}
					{#if c.key === 'full_name'}
						<div class="row">
							<Avatar name={u.full_name} src={u.image_url} size={26} />
							<span style="font-weight:600">{u.full_name}</span>
							{#if u.id === session.user?.id}<span class="muted small">{t('common.you')}</span>{/if}
						</div>
					{:else if c.key === 'user_name'}<span class="mono">{u.user_name}</span>
					{:else if c.key === 'user_type'}{tl(u.user_type)}
					{:else if c.key === 'status'}<StatusBadge status={u.status} />
					{:else if c.key === 'created_at'}<span class="tabular">{fmtDate(u.created_at)}</span>
					{:else}{field(u, c.key)}{/if}
				{/snippet}
			</DataTable>
		</div>
	</div>

	<Drawer
		open={drawerOpen}
		title={editing ? t('users.editTitle') : t('users.new')}
		subtitle={editing ? t('users.editSubtitle', { user: editing.user_name, date: fmtDate(editing.created_at) }) : t('users.newSubtitle')}
		onclose={() => (drawerOpen = false)}
	>
		<UserForm user={editing} formId="user-form" onsaved={saved} />
		{#if editing}
			{#key editing.id}<PasswordResetForm user={editing} />{/key}
		{/if}
		{#snippet footer()}
			<button class="btn" onclick={() => (drawerOpen = false)}>{t('common.close')}</button>
			<button class="btn primary" type="submit" form="user-form">{editing ? t('common.saveChanges') : t('users.create')}</button>
		{/snippet}
	</Drawer>
	{#if lookupStore.userTypes.length === 0}
		<p class="form-error">{t('users.noTypes')}</p>
	{/if}
</AdminGuard>

<style>
	.content {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: 16px 20px;
	}
	.table-card {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
		overflow: hidden;
	}
</style>
