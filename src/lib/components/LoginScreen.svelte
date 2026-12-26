<script lang="ts">
	import { goto } from '$app/navigation';
	import { session } from '../stores/session.svelte';
	import Icon from './Icon.svelte';

	let userName = $state('');
	let password = $state('');
	let error = $state('');
	let busy = $state(false);

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		error = '';
		busy = true;
		try {
			await session.login(userName, password);
			// Start every fresh sign-in on the ticket queue (the previous user may have been on an admin page).
			await goto('/repairs', { replace: true });
		} catch (err) {
			error = err instanceof Error ? err.message : String(err);
			password = '';
		} finally {
			busy = false;
		}
	}
</script>

<div class="screen">
	<form class="panel card" onsubmit={submit}>
		<div class="head">
			<span class="logo"><Icon name="wrench" size={20} /></span>
			<div>
				<h1>RepairDesk</h1>
				<div class="muted small">Staff sign-in</div>
			</div>
		</div>

		{#if error}<div class="form-error" role="alert">{error}</div>{/if}

		<label class="field">
			<span>User name</span>
			<!-- svelte-ignore a11y_autofocus -->
			<input bind:value={userName} autocomplete="username" autofocus required />
		</label>
		<label class="field">
			<span>Password</span>
			<input type="password" bind:value={password} autocomplete="current-password" required />
		</label>

		<button class="btn primary submit" disabled={busy}>
			<Icon name="lock" size={14} />
			{busy ? 'Signing in…' : 'Sign in'}
		</button>
		<p class="muted small hint">Accounts that are Inactive or Disabled cannot sign in.</p>
	</form>
</div>

<style>
	.screen {
		height: 100vh;
		display: grid;
		place-items: center;
		background:
			radial-gradient(circle at 20% 10%, #1e293b 0, transparent 50%),
			linear-gradient(160deg, #0f172a, #1e293b);
	}
	.panel {
		width: 340px;
		padding: 24px;
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	.head {
		display: flex;
		align-items: center;
		gap: 12px;
		margin-bottom: 4px;
	}
	.logo {
		width: 40px;
		height: 40px;
		border-radius: 10px;
		background: #134e4a;
		color: #5eead4;
		display: grid;
		place-items: center;
	}
	.submit {
		justify-content: center;
		padding: 8px;
	}
	.hint {
		margin: 0;
		text-align: center;
	}
</style>
