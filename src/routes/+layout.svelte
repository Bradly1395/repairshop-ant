<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import { onMount } from 'svelte';
	import { initDatabase } from '#lib/db/index.ts';
	import { isTauri } from '#lib/db/tauri-client.ts';
	import { session } from '#lib/stores/session.svelte.ts';
	import { lookupStore } from '#lib/stores/lookups.svelte.ts';
	import LoginScreen from '#lib/components/LoginScreen.svelte';
	import Sidebar from '#lib/components/Sidebar.svelte';
	import UiHost from '#lib/components/UiHost.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	let phase = $state<'loading' | 'ready' | 'error'>('loading');
	let error = $state('');

	onMount(async () => {
		try {
			if (!isTauri()) throw new Error('RepairDesk must run inside the Tauri desktop shell (npm run tauri dev).');
			await initDatabase();
			await lookupStore.load();
			await session.restore();
			phase = 'ready';
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
			phase = 'error';
		}
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>RepairDesk</title>
</svelte:head>

{#if phase === 'loading'}
	<div class="center muted">Opening database…</div>
{:else if phase === 'error'}
	<div class="center">
		<div class="card card-body" style="max-width:520px">
			<h2>Unable to start</h2>
			<p class="form-error">{error}</p>
		</div>
	</div>
{:else if !session.user}
	<LoginScreen />
{:else}
	<div class="shell">
		<Sidebar />
		<main>{@render children()}</main>
	</div>
{/if}

<UiHost />

<style>
	.center {
		height: 100vh;
		display: grid;
		place-items: center;
	}
	.shell {
		display: flex;
		height: 100vh;
	}
	main {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		overflow: hidden;
	}
</style>
