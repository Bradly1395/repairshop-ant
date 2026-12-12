import type { SqlClient } from './client';

/** Default database file, created in the app's config dir (e.g. %APPDATA%\com.repairshop.desk). */
export const DB_URL = 'sqlite:repairshop.db';

/** Connect through tauri-plugin-sql. Imported lazily so non-Tauri contexts never load the plugin. */
export async function connectTauri(url: string = DB_URL): Promise<SqlClient> {
	const { default: Database } = await import('@tauri-apps/plugin-sql');
	const conn = await Database.load(url);
	return {
		select: <T>(sql: string, params: unknown[] = []) => conn.select<T[]>(sql, params),
		execute: async (sql: string, params: unknown[] = []) => {
			const r = await conn.execute(sql, params);
			return { rowsAffected: r.rowsAffected, lastInsertId: Number(r.lastInsertId ?? 0) };
		}
	};
}

export function isTauri(): boolean {
	return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}
