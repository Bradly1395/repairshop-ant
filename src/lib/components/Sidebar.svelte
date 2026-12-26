<script lang="ts">
	import { page } from '$app/state';
	import { NAV } from '../nav';
	import { isTauri } from '../platform';
	import { session } from '../stores/session.svelte';
	import { ui } from '../stores/ui.svelte';
	import Avatar from './Avatar.svelte';
	import Icon from './Icon.svelte';

	const browserMode = !isTauri();
	const items = $derived(NAV.filter((n) => !n.adminOnly || session.isAdmin));

	async function signOut() {
		const ok = await ui.confirm({
			title: 'Switch user',
			message: 'Sign out so another staff member can sign in?',
			confirmLabel: 'Sign out'
		});
		if (ok) session.logout();
	}
</script>

<nav class="sidebar">
	<div class="brand">
		<span class="logo"><Icon name="wrench" size={16} /></span>
		<div>
			<div class="name">RepairDesk</div>
			<div class="tag">PC Repair Shop</div>
		</div>
	</div>

	<ul>
		{#each items as n (n.href)}
			<li>
				<a href={n.href} class:active={page.url.pathname.startsWith(n.href)}>
					<Icon name={n.icon} />
					<span>{n.label}</span>
				</a>
			</li>
		{/each}
	</ul>

	<div class="spacer"></div>

	{#if browserMode}
		<div class="mode" title="Running in a web browser. Data is stored in this browser's local storage (IndexedDB), not in the desktop app's database file.">
			Browser mode · data saved in this browser
		</div>
	{/if}

	{#if session.user}
		<div class="me">
			<Avatar name={session.user.full_name} src={session.user.image_url} size={34} />
			<div class="who">
				<div class="full">{session.user.full_name}</div>
				<div class="role">{session.user.user_type} · @{session.user.user_name}</div>
			</div>
			<button class="out" title="Sign out / switch user" onclick={signOut}>
				<Icon name="logout" />
			</button>
		</div>
	{/if}
</nav>

<style>
	.sidebar {
		width: 228px;
		flex: none;
		background: var(--sidebar);
		color: var(--sidebar-text);
		display: flex;
		flex-direction: column;
		padding: 12px 10px;
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 4px 8px 16px;
	}
	.logo {
		width: 30px;
		height: 30px;
		border-radius: 8px;
		background: #134e4a;
		color: #5eead4;
		display: grid;
		place-items: center;
	}
	.name {
		color: #fff;
		font-weight: 700;
		font-size: 14px;
	}
	.tag {
		font-size: 11px;
		color: #64748b;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	a {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 8px 10px;
		border-radius: 6px;
		color: inherit;
		text-decoration: none;
		font-weight: 500;
	}
	a:hover {
		background: var(--sidebar-2);
		color: #fff;
	}
	a.active {
		background: var(--sidebar-2);
		color: #fff;
		box-shadow: inset 3px 0 0 #2dd4bf;
	}
	a.active :global(svg) {
		color: #5eead4;
	}
	.mode {
		margin: 0 4px 8px;
		padding: 6px 8px;
		border: 1px dashed #334155;
		border-radius: 6px;
		font-size: 11px;
		color: #94a3b8;
	}
	.me {
		display: flex;
		align-items: center;
		gap: 9px;
		padding: 10px 8px;
		border-top: 1px solid #1e293b;
	}
	.who {
		flex: 1;
		min-width: 0;
	}
	.full {
		color: #fff;
		font-weight: 600;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.role {
		font-size: 11px;
		color: #94a3b8;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.out {
		background: none;
		border: 1px solid #334155;
		color: #cbd5e1;
		border-radius: 6px;
		padding: 5px;
		cursor: pointer;
		display: inline-flex;
	}
	.out:hover {
		background: #1e293b;
		color: #fff;
	}
</style>
