/**
 * SqlClient backed by sql.js (SQLite compiled to WebAssembly) for browser mode.
 *
 * The whole database lives in memory and is written to a `Persistence` adapter (IndexedDB in the
 * browser) shortly after each write. This module has no browser-only imports, so Node tests can
 * use it too.
 */
import type { SqlClient } from './client';

export interface Persistence {
	load(): Promise<Uint8Array | null>;
	save(data: Uint8Array): Promise<void>;
}

export interface SqlJsClient extends SqlClient {
	/** Write pending changes to persistence right away (e.g. on page hide). */
	flush(): Promise<void>;
	/** Raw database file bytes, for backups. */
	exportBytes(): Uint8Array;
}

export interface SqlJsOptions {
	persistence?: Persistence;
	/** Resolves the sql-wasm.wasm URL (needed in the browser, where Vite fingerprints assets). */
	locateFile?: (file: string) => string;
	/** Debounce before persisting after a write. */
	saveDelayMs?: number;
}

type BindValue = number | string | Uint8Array | null;

function toBind(params: unknown[]): BindValue[] {
	return params.map((p) => {
		if (p === undefined || p === null) return null;
		if (typeof p === 'boolean') return p ? 1 : 0;
		if (typeof p === 'bigint') return Number(p);
		return p as BindValue;
	});
}

export async function connectSqlJs(opts: SqlJsOptions = {}): Promise<SqlJsClient> {
	const { default: initSqlJs } = await import('sql.js');
	const SQL = await initSqlJs(opts.locateFile ? { locateFile: opts.locateFile } : undefined);
	const initial = (await opts.persistence?.load()) ?? null;
	const db = initial ? new SQL.Database(initial) : new SQL.Database();

	let dirty = false;
	let timer: ReturnType<typeof setTimeout> | undefined;
	let saving: Promise<void> = Promise.resolve();

	async function flush(): Promise<void> {
		clearTimeout(timer);
		if (!dirty || !opts.persistence) return;
		dirty = false;
		const bytes = db.export();
		// Serialise saves so an older snapshot never overwrites a newer one.
		saving = saving.then(() => opts.persistence!.save(bytes));
		await saving;
	}

	function schedule() {
		dirty = true;
		clearTimeout(timer);
		timer = setTimeout(() => void flush(), opts.saveDelayMs ?? 200);
	}

	return {
		async select<T>(sql: string, params: unknown[] = []): Promise<T[]> {
			const stmt = db.prepare(sql);
			try {
				stmt.bind(toBind(params));
				const rows: T[] = [];
				while (stmt.step()) rows.push(stmt.getAsObject() as T);
				return rows;
			} finally {
				stmt.free();
			}
		},
		async execute(sql: string, params: unknown[] = []) {
			db.run(sql, toBind(params));
			const rowsAffected = db.getRowsModified();
			const lastInsertId = Number(db.exec('SELECT last_insert_rowid()')[0]?.values[0]?.[0] ?? 0);
			schedule();
			return { rowsAffected, lastInsertId };
		},
		flush,
		exportBytes: () => db.export()
	};
}
