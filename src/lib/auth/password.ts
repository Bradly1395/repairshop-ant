/**
 * Password hashing facade. In the app it calls the Rust Argon2id commands (`src-tauri/src/auth.rs`),
 * so plaintext never touches the database. Tests can inject another implementation.
 */

export interface PasswordHasher {
	hash(password: string): Promise<string>;
	verify(password: string, hash: string): Promise<boolean>;
}

export const MIN_PASSWORD_LENGTH = 6;

const tauriHasher: PasswordHasher = {
	async hash(password) {
		const { invoke } = await import('@tauri-apps/api/core');
		return invoke<string>('hash_password', { password });
	},
	async verify(password, hash) {
		const { invoke } = await import('@tauri-apps/api/core');
		return invoke<boolean>('verify_password', { password, hash });
	}
};

let hasher: PasswordHasher = tauriHasher;

export function setPasswordHasher(h: PasswordHasher): void {
	hasher = h;
}

export function hashPassword(password: string): Promise<string> {
	return hasher.hash(password);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
	return hasher.verify(password, hash);
}

/** Returns an error message, or null when the pair is acceptable. */
export function validateNewPassword(password: string, confirm: string): string | null {
	if (password.length < MIN_PASSWORD_LENGTH)
		return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
	if (password !== confirm) return 'Passwords do not match.';
	return null;
}
