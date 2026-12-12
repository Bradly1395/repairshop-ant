<script lang="ts">
	import { users as usersRepo, friendlyDbError } from '../db/index';
	import { validateNewPassword } from '../auth/password';
	import { ui } from '../stores/ui.svelte';
	import type { SafeUser } from '../types';
	import Icon from './Icon.svelte';

	let { user }: { user: SafeUser } = $props();

	let password = $state('');
	let confirm = $state('');
	let error = $state('');
	let busy = $state(false);

	async function reset(e: SubmitEvent) {
		e.preventDefault();
		error = validateNewPassword(password, confirm) ?? '';
		if (error) return;
		busy = true;
		try {
			await usersRepo.setPassword(user.id, password);
			password = confirm = '';
			ui.toast(`Password reset for ${user.full_name}.`);
		} catch (err) {
			error = friendlyDbError(err);
		} finally {
			busy = false;
		}
	}
</script>

<form class="reset card" onsubmit={reset} autocomplete="off">
	<div class="row"><Icon name="key" size={14} /><h3>Reset password</h3></div>
	{#if error}<div class="form-error">{error}</div>{/if}
	<div class="form-grid">
		<label class="field"><span>New password</span><input type="password" bind:value={password} autocomplete="new-password" /></label>
		<label class="field"><span>Confirm</span><input type="password" bind:value={confirm} autocomplete="new-password" /></label>
	</div>
	<div class="row"><span class="spacer"></span><button class="btn" disabled={busy || !password}>Set new password</button></div>
</form>

<style>
	.reset {
		margin-top: 18px;
		padding: 12px;
		display: flex;
		flex-direction: column;
		gap: 10px;
		background: var(--surface-2);
		box-shadow: none;
	}
</style>
