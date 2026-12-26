/** Database bootstrap: connect → enable FKs → migrate → seed. */
import { db, scalar, setClient, type SqlClient } from './client';
import { MIGRATIONS } from './migrations';
import { seedDatabase } from './seed';

export async function runMigrations(): Promise<number> {
	const c = db();
	const current = (await scalar<number>('PRAGMA user_version')) ?? 0;
	for (const m of MIGRATIONS) {
		if (m.version <= current) continue;
		for (const stmt of m.statements) await c.execute(stmt);
		// PRAGMA does not accept bound parameters; version is a trusted integer constant.
		await c.execute(`PRAGMA user_version = ${Math.trunc(m.version)}`);
	}
	return (await scalar<number>('PRAGMA user_version')) ?? 0;
}

let ready: Promise<void> | null = null;

/**
 * Initialise once per app session. Pass a client explicitly (tests) or let it pick the platform
 * backend: tauri-plugin-sql in the desktop shell, sql.js + IndexedDB in a browser.
 */
export function initDatabase(client?: SqlClient): Promise<void> {
	if (ready) return ready;
	ready = (async () => {
		if (client) setClient(client);
		else {
			const { connectDefault } = await import('./connect');
			setClient(await connectDefault());
		}
		await db().execute('PRAGMA foreign_keys = ON');
		await runMigrations();
		await seedDatabase();
	})();
	ready.catch(() => (ready = null));
	return ready;
}
