/** Authentication service: verifies credentials and enforces account status. */
import { getAuthRecord, getUser } from '../db/repositories/users';
import { verifyPassword } from './password';
import type { SafeUser } from '../types';
import { t, tl } from '../i18n';

export class AuthError extends Error {}

/** Only users whose status is exactly "Active" may sign in (Inactive / Disabled are blocked). */
export function isLoginAllowed(statusDescription: string | null | undefined): boolean {
	return (statusDescription ?? '').trim().toLowerCase() === 'active';
}

export async function authenticate(userName: string, password: string): Promise<SafeUser> {
	if (!userName.trim() || !password) throw new AuthError(t('auth.enterCredentials'));
	const rec = await getAuthRecord(userName);
	const ok = rec ? await verifyPassword(password, rec.pass_hash) : false;
	if (!rec || !ok) throw new AuthError(t('auth.invalid'));
	if (!isLoginAllowed(rec.status))
		throw new AuthError(t('auth.blocked', { status: tl(rec.status).toLowerCase() }));
	const user = await getUser(rec.id);
	if (!user) throw new AuthError(t('auth.notFound'));
	return user;
}
