<script lang="ts">
	import { users as usersRepo } from '#lib/db/index.ts';
	import { filters, type UserRoleFilter } from '#lib/stores/filters.svelte.ts';
	import { lookupStore } from '#lib/stores/lookups.svelte.ts';
	import { session } from '#lib/stores/session.svelte.ts';
	import { field } from '#lib/utils/format.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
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
		{ value: 'all', label: 'All Users' },
		{ value: 'Admin', label: 'Administrators' },
		{ value: 'Technician', label: 'Technicians' },
		{ value: 'Reception', label: 'Reception & Intake' },
		{ value: 'Field Agent', label: 'Field Agents' }
	];

	const COLUMNS: Column[] = [
		{ key: 'full_name', label: 'Staff member' },
		{ key: 'user_name', label: 'User name', width: '140px' },
		{ key: 'user_type', label: 'Role', width: '130px' },
		{ key: 'status', label: 'Status', width: '110px' },
		{ key: 'email', label: 'Email' },
		{ key: 'phone', label: 'Phone', width: '140px' },
		{ key: 'created_at', label: 'Created', width: '120px' }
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
		ui.toast(editing ? 'User updated.' : 'User created.');
		await load();
		editing = all.find((u) => u.id === id) ?? null;
		if (!editing) drawerOpen = false;
	}
</script>

<AdminGuard>
	<PageHeader title="User Management" subtitle="Staff directory, roles and sign-in access">
		{#snippet actions()}
			<button class="btn primary" onclick={openNew}><Icon name="plus" size={14} /> New user</button>
		{/snippet}
	</PageHeader>

	<div class="content">
		<div class="toolbar">
			<FilterPills options={pills} bind:value={f.role} />
			<span class="spacer"></span>
			<SearchInput bind:value={f.search} placeholder="Search name, user name, email, phone" width={300} />
		</div>

		<div class="card table-card">
			<DataTable columns={COLUMNS} {rows} {loading} selectedId={drawerOpen ? editing?.id : null} onselect={openEdit} empty="No staff match these filters.">
				{#snippet cell(u, c)}
					{#if c.key === 'full_name'}
						<div class="row">
							<Avatar name={u.full_name} src={u.image_url} size={26} />
							<span style="font-weight:600">{u.full_name}</span>
							{#if u.id === session.user?.id}<span class="muted small">(you)</span>{/if}
						</div>
					{:else if c.key === 'user_name'}<span class="mono">{u.user_name}</span>
					{:else if c.key === 'status'}<StatusBadge status={u.status} />
					{:else if c.key === 'created_at'}<span class="tabular">{fmtDate(u.created_at)}</span>
					{:else}{field(u, c.key)}{/if}
				{/snippet}
			</DataTable>
		</div>
	</div>

	<Drawer
		open={drawerOpen}
		title={editing ? 'Edit user' : 'New user'}
		subtitle={editing ? `@${editing.user_name} · created ${fmtDate(editing.created_at)}` : 'Create a staff sign-in'}
		onclose={() => (drawerOpen = false)}
	>
		<UserForm user={editing} formId="user-form" onsaved={saved} />
		{#if editing}
			{#key editing.id}<PasswordResetForm user={editing} />{/key}
		{/if}
		{#snippet footer()}
			<button class="btn" onclick={() => (drawerOpen = false)}>Close</button>
			<button class="btn primary" type="submit" form="user-form">{editing ? 'Save changes' : 'Create user'}</button>
		{/snippet}
	</Drawer>
	{#if lookupStore.userTypes.length === 0}
		<p class="form-error">No user types defined — add some under Lookups & Settings.</p>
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
