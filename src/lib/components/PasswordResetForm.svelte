<script lang="ts">
	import { users as usersRepo, friendlyDbError } from '../db/index';
	import { validateNewPassword } from '../auth/password';
	import { ui } from '../stores/ui.svelte';
	import { t } from '../i18n';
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
			ui.toast(t('pwReset.done', { name: user.full_name }));
		} catch (err) {
			error = friendlyDbError(err);
		} finally {
			busy = false;
		}
	}
</script>

<form class="reset card" onsubmit={reset} autocomplete="off">
	<div class="row"><Icon name="key" size={14} /><h3>{t('pwReset.title')}</h3></div>
	{#if error}<div class="form-error">{error}</div>{/if}
	<div class="form-grid">
		<label class="field"><span>{t('pwReset.new')}</span><input type="password" bind:value={password} autocomplete="new-password" /></label>
		<label class="field"><span>{t('pwReset.confirm')}</span><input type="password" bind:value={confirm} autocomplete="new-password" /></label>
	</div>
	<div class="row"><span class="spacer"></span><button class="btn" disabled={busy || !password}>{t('pwReset.submit')}</button></div>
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
