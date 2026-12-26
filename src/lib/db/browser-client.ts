/**
 * Browser-mode database: sql.js + IndexedDB persistence.
 * Only imported at runtime when not running inside Tauri (see `connect.ts`).
 */
import wasmUrl from 'sql.js/dist/sql-wasm-browser.wasm?url';
import { connectSqlJs, type Persistence, type SqlJsClient } from './sqljs-client';

const IDB_NAME = 'repairdesk';
const IDB_STORE = 'files';
const IDB_KEY = 'repairshop.db';

function openIdb(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		const req = indexedDB.open(IDB_NAME, 1);
		req.onupgradeneeded = () => req.result.createObjectStore(IDB_STORE);
		req.onsuccess = () => resolve(req.result);
		req.onerror = () => reject(req.error);
	});
}

function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
	return openIdb().then(
		(idb) =>
			new Promise<T>((resolve, reject) => {
				const t = idb.transaction(IDB_STORE, mode);
				const req = fn(t.objectStore(IDB_STORE));
				t.oncomplete = () => (idb.close(), resolve(req.result));
				t.onerror = () => (idb.close(), reject(t.error));
			})
	);
}

export const indexedDbPersistence: Persistence = {
	async load() {
		const v = await tx<unknown>('readonly', (s) => s.get(IDB_KEY));
		return v instanceof Uint8Array ? v : v instanceof ArrayBuffer ? new Uint8Array(v) : null;
	},
	async save(data) {
		await tx('readwrite', (s) => s.put(data, IDB_KEY));
	}
};

let client: SqlJsClient | null = null;

export async function connectBrowser(): Promise<SqlJsClient> {
	if (client) return client;
	client = await connectSqlJs({ persistence: indexedDbPersistence, locateFile: () => wasmUrl });
	// Make sure the last edits land before the tab is hidden or closed.
	const flush = () => void client?.flush();
	addEventListener('pagehide', flush);
	document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flush());
	// Ask the browser not to evict our data under storage pressure (best effort).
	void navigator.storage?.persist?.();
	return client;
}

/** Download the browser database as a .db file (opens in any SQLite tool, or the desktop app). */
export async function downloadBrowserBackup(): Promise<void> {
	const c = await connectBrowser();
	await c.flush();
	const bytes = c.exportBytes();
	const blob = new Blob([bytes.slice().buffer], { type: 'application/vnd.sqlite3' });
	const a = document.createElement('a');
	a.href = URL.createObjectURL(blob);
	a.download = `repairshop-${new Date().toISOString().slice(0, 10)}.db`;
	a.click();
	setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
