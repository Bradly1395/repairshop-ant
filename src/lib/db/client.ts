/**
 * Thin SQL client abstraction.
 *
 * Repositories only talk to `db()`, never to Tauri directly. In the app the client is backed by
 * `tauri-plugin-sql` (see `tauri-client.ts`); in Node tests it can be swapped for any SQLite
 * driver via `setClient()`. Always use `?` positional placeholders.
 */
import { t } from '../i18n';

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
		return t('errors.fk');
	if (/UNIQUE constraint failed: users\.user_name/i.test(msg)) return t('errors.userNameTaken');
	if (/UNIQUE constraint failed: repairs\.ticket_number/i.test(msg)) return t('errors.ticketTaken');
	if (/UNIQUE constraint failed/i.test(msg)) return t('errors.unique');
	const scoped = msg.match(/STATUS_SCOPE: (\w+) requires a status of type "(\w+)"/);
	if (scoped) return t('errors.statusScope', { table: scoped[1], scope: scoped[2] });
	const scope = msg.match(/STATUS_SCOPE: (.+)/);
	if (scope) return scope[1];
	return msg;
}
