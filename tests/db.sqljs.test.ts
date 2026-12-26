/**
 * Data-layer suite on sql.js — the exact backend used in browser mode — with the real WASM
 * Argon2id hasher and a persistence round-trip (save, reopen, read back).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { connectSqlJs, type Persistence } from '../src/lib/db/sqljs-client';
import { setPasswordHasher } from '../src/lib/auth/password';
import { wasmArgon2Hasher } from '../src/lib/auth/argon2-wasm';
import { runDbSuite } from './suite';

let stored: Uint8Array | null = null;
const memory: Persistence = {
	load: async () => stored,
	save: async (b) => void (stored = b)
};

const client = await connectSqlJs({ persistence: memory, saveDelayMs: 5 });

// Import order matters: suite.ts installs a fast stand-in hasher, so override it afterwards.
setPasswordHasher(wasmArgon2Hasher);

await runDbSuite(client, () => client.flush());

test('persisted bytes reopen as a complete database', async () => {
	await client.flush();
	assert.ok(stored && stored.length > 0);
	const reopened = await connectSqlJs({ persistence: memory });
	const [{ n }] = await reopened.select<{ n: number }>('SELECT COUNT(*) AS n FROM users');
	assert.ok(n >= 2);
	const [{ user_version: v }] = await reopened.select<{ user_version: number }>('PRAGMA user_version');
	assert.ok(v >= 1);
	const [admin] = await reopened.select<{ pass_hash: string }>("SELECT pass_hash FROM users WHERE user_name = 'admin'");
	assert.ok(await wasmArgon2Hasher.verify('admin123', admin.pass_hash));
});
