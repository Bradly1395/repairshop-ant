/** Runtime platform detection. The same frontend runs in the Tauri shell and in a plain browser. */

export type Platform = 'tauri' | 'browser';

export function isTauri(): boolean {
	return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export function currentPlatform(): Platform {
	return isTauri() ? 'tauri' : 'browser';
}
