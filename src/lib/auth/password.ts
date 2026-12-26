/**
 * Password hashing facade. Inside Tauri it calls the Rust Argon2id commands
 * (`src-tauri/src/auth.rs`); in a plain browser it uses the compatible WASM implementation
 * (`argon2-wasm.ts`). Plaintext never touches the database. Tests can inject another hasher.
 */
import { isTauri } from '../platform';
import { wasmArgon2Hasher } from './argon2-wasm';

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

/** Chooses the backend per call, so detection happens at runtime rather than import time. */
const platformHasher: PasswordHasher = {
	hash: (p) => (isTauri() ? tauriHasher : wasmArgon2Hasher).hash(p),
	verify: (p, h) => (isTauri() ? tauriHasher : wasmArgon2Hasher).verify(p, h)
};

let hasher: PasswordHasher = platformHasher;

export function setPasswordHasher(h: PasswordHasher): void {
	hasher = h;
}

export async function hashPassword(password: string): Promise<string> {
	// Enforced here too so every backend applies the same rule as the Rust command.
	if (password.length < MIN_PASSWORD_LENGTH)
		throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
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
