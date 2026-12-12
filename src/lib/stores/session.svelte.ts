/** Active signed-in staff member. Persisted in sessionStorage so a webview reload keeps you in. */
import { authenticate } from '../auth/service';
import { isLoginAllowed } from '../auth/service';
import { getUser } from '../db/repositories/users';
import type { SafeUser } from '../types';

const KEY = 'repairdesk.session.userId';

class Session {
	user = $state<SafeUser | null>(null);

	isAdmin = $derived(this.user?.user_type === 'Admin');

	async login(userName: string, password: string): Promise<void> {
		this.user = await authenticate(userName, password);
		sessionStorage.setItem(KEY, String(this.user.id));
	}

	logout(): void {
		this.user = null;
		sessionStorage.removeItem(KEY);
	}

	/** Re-load the stored user, dropping the session if the account was disabled meanwhile. */
	async restore(): Promise<void> {
		const id = Number(sessionStorage.getItem(KEY));
		if (!id) return;
		const u = await getUser(id);
		if (u && isLoginAllowed(u.status)) this.user = u;
		else this.logout();
	}

	/** Refresh the badge after the current user edits their own profile. */
	async refresh(): Promise<void> {
		if (this.user) await this.restore();
	}
}

export const session = new Session();
