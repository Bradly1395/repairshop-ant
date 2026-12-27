<script lang="ts">
	/**
	 * Create / edit a staff account. Creation requires password + confirmation; editing never
	 * touches the password (use PasswordResetForm).
	 */
	import { users as usersRepo, friendlyDbError } from '../db/index';
	import { validateNewPassword } from '../auth/password';
	import { lookupStore } from '../stores/lookups.svelte';
	import { session } from '../stores/session.svelte';
	import { t, tl } from '../i18n';
	import type { SafeUser, UserInput } from '../types';
	import Avatar from './Avatar.svelte';
	import IdSelect from './IdSelect.svelte';
	import StatusSelect from './StatusSelect.svelte';

	let {
		user,
		formId,
		onsaved
	}: { user: SafeUser | null; formId: string; onsaved: (id: number) => void } = $props();

	type FormState = Omit<UserInput, 'user_type_id' | 'status_id'> & {
		user_type_id: number | null;
		status_id: number | null;
	};

	function blank(): FormState {
		return {
			full_name: '',
			user_name: '',
			user_type_id: lookupStore.userTypeId('Technician') ?? lookupStore.userTypes[0]?.id ?? null,
			status_id: lookupStore.statusId('user', 'Active') ?? lookupStore.firstStatusId('user'),
			email: '',
			phone: '',
			image_url: ''
		};
	}

	// Form state is (re)initialised whenever a different user is opened.
	let form = $state<FormState>(blank());
	let password = $state('');
	let confirm = $state('');
	let error = $state('');
	
	$effect.pre(() => {
		const u = user;
		form = u
			? {
					full_name: u.full_name,
					user_name: u.user_name,
					user_type_id: u.user_type_id,
					status_id: u.status_id,
					email: u.email ?? '',
					phone: u.phone ?? '',
					image_url: u.image_url ?? ''
				}
			: blank();
		password = confirm = error = '';
	});

	const userTypeOptions = $derived(lookupStore.userTypes.map((u) => ({ id: u.id, label: tl(u.description) })));

	async function validate(): Promise<string | null> {
		if (!form.full_name.trim()) return t('userForm.err.fullName');
		if (!form.user_type_id || !form.status_id) return t('userForm.err.roleStatus');
		if (!/^[A-Za-z0-9._-]{3,32}$/.test(form.user_name.trim()))
			return t('userForm.err.userName');
		if (await usersRepo.userNameTaken(form.user_name, user?.id)) return t('errors.userNameTaken');
		if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) return t('errors.email');
		if (!user) {
			const pw = validateNewPassword(password, confirm);
			if (pw) return pw;
		}
		if (user) {
			const adminId = lookupStore.userTypeId('Admin');
			const activeId = lookupStore.statusId('user', 'Active');
			const staysActiveAdmin = form.user_type_id === adminId && form.status_id === activeId;
			if (user.id === session.user?.id && form.status_id !== activeId)
				return t('userForm.err.selfDeactivate');
			if (!staysActiveAdmin && (await usersRepo.countActiveAdmins(user.id)) === 0)
				return t('userForm.err.lastAdmin');
		}
		return null;
	}

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		error = '';
		try {
			const problem = await validate();
			if (problem) {
				error = problem;
				return;
			}
			const input = form as UserInput; // non-null role/status checked in validate()
			let id: number;
			if (user) {
				await usersRepo.updateUser(user.id, input);
				id = user.id;
				if (id === session.user?.id) await session.refresh();
			} else {
				id = await usersRepo.createUser(input, password);
			}
			onsaved(id);
		} catch (err) {
			error = friendlyDbError(err);
		}
	}
</script>

<form id={formId} class="form-grid" onsubmit={submit} autocomplete="off">
	{#if error}<div class="form-error span-all" role="alert">{error}</div>{/if}

	<div class="span-all row preview">
		<Avatar name={form.full_name || t('userForm.newPreview')} src={form.image_url} size={44} />
		<div>
			<div style="font-weight:600">{form.full_name || t('userForm.newPreview')}</div>
			<div class="muted small">@{form.user_name || t('userForm.usernamePh')}</div>
		</div>
	</div>

	<div class="form-section">{t('userForm.identity')}</div>
	<label class="field span-all"><span class="req">{t('userForm.fullName')}</span><input bind:value={form.full_name} required /></label>
	<label class="field"><span class="req">{t('login.userName')}</span><input bind:value={form.user_name} required /></label>
	<label class="field"><span class="req">{t('userForm.role')}</span><IdSelect bind:value={form.user_type_id} options={userTypeOptions} allowNone={false} /></label>
	<label class="field"><span class="req">{t('common.status')}</span><StatusSelect type="user" bind:value={form.status_id} /></label>
	<div></div>

	<div class="form-section">{t('userForm.contact')}</div>
	<label class="field"><span>{t('common.email')}</span><input type="email" bind:value={form.email} /></label>
	<label class="field"><span>{t('common.phone')}</span><input bind:value={form.phone} /></label>
	<label class="field span-all"><span>{t('userForm.imageUrl')}</span><input bind:value={form.image_url} placeholder={t('userForm.imagePh')} /></label>

	{#if !user}
		<div class="form-section">{t('userForm.password')}</div>
		<label class="field"><span class="req">{t('userForm.password')}</span><input type="password" bind:value={password} autocomplete="new-password" required /></label>
		<label class="field"><span class="req">{t('userForm.confirm')}</span><input type="password" bind:value={confirm} autocomplete="new-password" required /></label>
		<div class="span-all muted small">{t('userForm.pwHint')}</div>
	{/if}
</form>

<style>
	.preview {
		gap: 12px;
		padding: 10px;
		background: var(--surface-2);
		border: 1px solid var(--border);
		border-radius: 8px;
	}
</style>
