/** Data-layer suite on node:sqlite (same SQLite engine family as the desktop backend). */
import { DatabaseSync } from 'node:sqlite';
import type { SqlClient } from '../src/lib/db/client';
import { runDbSuite } from './suite';

const d = new DatabaseSync(':memory:');
const client: SqlClient = {
	async select<T>(sql: string, params: unknown[] = []) {
		return d.prepare(sql).all(...(params as never[])) as T[];
	},
	async execute(sql: string, params: unknown[] = []) {
		const r = d.prepare(sql).run(...(params as never[]));
		return { rowsAffected: Number(r.changes), lastInsertId: Number(r.lastInsertRowid) };
	}
};

await runDbSuite(client);
