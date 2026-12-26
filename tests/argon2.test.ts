/** The browser's WASM Argon2id must interoperate with the Rust `argon2` crate (desktop). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wasmArgon2Hasher } from '../src/lib/auth/argon2-wasm';

// Produced by the desktop app (Rust argon2 0.5, defaults) for the seeded admin password.
const RUST_HASH =
	'$argon2id$v=19$m=19456,t=2,p=1$eNb1CDDhZHxOAZ2j3/by/Q$UuJHRZofWfcsBYLH111BqDLZjHjynUopmb9ozDfhcrc';

test('WASM verifies a hash created by the Rust backend', async () => {
	assert.equal(await wasmArgon2Hasher.verify('admin123', RUST_HASH), true);
	assert.equal(await wasmArgon2Hasher.verify('wrong', RUST_HASH), false);
});

test('WASM hashes use the same PHC format and parameters as Rust', async () => {
	const h = await wasmArgon2Hasher.hash('secret123');
	assert.match(h, /^\$argon2id\$v=19\$m=19456,t=2,p=1\$[A-Za-z0-9+/]{22}\$[A-Za-z0-9+/]{43}$/);
	assert.equal(await wasmArgon2Hasher.verify('secret123', h), true);
	assert.equal(await wasmArgon2Hasher.verify('secret123', 'not-a-hash'), false);
});
