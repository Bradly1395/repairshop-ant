/**
 * Argon2id in WebAssembly (hash-wasm) for browser mode.
 *
 * Uses the same parameters as the Rust `argon2` crate defaults (m=19456 KiB, t=2, p=1, 32-byte
 * output, 16-byte salt) and the same PHC string format. A hash made by either side verifies on the
 * other, so a database file can move between the browser and the desktop app.
 */
import type { PasswordHasher } from './password';

export const ARGON2_PARAMS = { memorySize: 19456, iterations: 2, parallelism: 1, hashLength: 32 } as const;

export const wasmArgon2Hasher: PasswordHasher = {
	async hash(password) {
		const { argon2id } = await import('hash-wasm');
		const salt = new Uint8Array(16);
		crypto.getRandomValues(salt);
		return argon2id({ password, salt, ...ARGON2_PARAMS, outputType: 'encoded' });
	},
	async verify(password, hash) {
		if (!hash.startsWith('$argon2')) return false;
		const { argon2Verify } = await import('hash-wasm');
		try {
			return await argon2Verify({ password, hash });
		} catch {
			return false;
		}
	}
};
