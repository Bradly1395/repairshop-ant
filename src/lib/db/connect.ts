/** Picks the database backend for the current platform. */
import { isTauri } from '../platform';
import type { SqlClient } from './client';

export async function connectDefault(): Promise<SqlClient> {
	if (isTauri()) {
		const { connectTauri } = await import('./tauri-client');
		return connectTauri();
	}
	const { connectBrowser } = await import('./browser-client');
	return connectBrowser();
}
