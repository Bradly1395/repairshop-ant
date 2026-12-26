/**
 * Thin SQL client abstraction.
 *
 * Repositories only talk to `db()`, never to a driver directly. `connect.ts` picks the backend:
 * `tauri-plugin-sql` in the desktop shell (`tauri-client.ts`) or sql.js + IndexedDB in a plain
 * browser (`browser-client.ts`). Tests can pass any SQLite driver via `setClient()`.
 * Always use `?` positional placeholders.
 */

export interface ExecResult {
	rowsAffected: number;
	lastInsertId: number;
}

export interface SqlClient {
	select<T>(sql: string, params?: unknown[]): Promise<T[]>;
	execute(sql: string, params?: unknown[]): Promise<ExecResult>;
}

let client: SqlClient | null = null;

export function setClient(c: SqlClient): void {
	client = c;
}

export function db(): SqlClient {
	if (!client) throw new Error('Database is not initialised. Call initDatabase() first.');
	return client;
}

/** Convenience: first row or null. */
export async function selectOne<T>(sql: string, params: unknown[] = []): Promise<T | null> {
	const rows = await db().select<T>(sql, params);
	return rows[0] ?? null;
}

/** Convenience: single scalar value from the first column of the first row. */
export async function scalar<T = number>(sql: string, params: unknown[] = []): Promise<T | null> {
	const row = await selectOne<Record<string, T>>(sql, params);
	if (!row) return null;
	const first = Object.values(row)[0];
	return (first ?? null) as T | null;
}

/** Turn blank strings into NULL so optional text columns stay clean. */
export function nn<T>(v: T): T | null {
	if (v === undefined || v === null) return null;
	if (typeof v === 'string' && v.trim() === '') return null;
	return typeof v === 'string' ? (v.trim() as T) : v;
}

/** Translate low-level SQLite errors into messages fit for the UI. */
export function friendlyDbError(e: unknown): string {
	const msg = e instanceof Error ? e.message : String(e);
	if (/FOREIGN KEY constraint failed/i.test(msg))
		return 'This record is referenced by other records and cannot be removed or changed that way.';
	if (/UNIQUE constraint failed: users\.user_name/i.test(msg)) return 'That user name is already taken.';
	if (/UNIQUE constraint failed: repairs\.ticket_number/i.test(msg)) return 'That ticket number already exists.';
	if (/UNIQUE constraint failed/i.test(msg)) return 'A record with that value already exists.';
	const scope = msg.match(/STATUS_SCOPE: (.+)/);
	if (scope) return scope[1];
	return msg;
}
