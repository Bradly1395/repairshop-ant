/**
 * Minimal, dependency-free i18n core.
 *
 * - `t(key, params)` looks up a message in the active locale, falls back to English, then to the
 *   key itself, and interpolates `{name}` placeholders.
 * - `tn(base, count)` picks the `_one` / `_other` variant of a message.
 * - `tl(value)` translates built-in lookup values (statuses, user/equipment/job types), which
 *   are always *stored* in English. Unknown (user-added) values pass through unchanged.
 *
 * This module is plain TypeScript (usable from repositories, services and Node tests). The
 * reactive wrapper for Svelte components lives in `locale.svelte.ts`.
 */
import { en, type MessageKey, type Messages } from './en';
import { es, esLookups } from './es';

export type Locale = 'en' | 'es';
export type { MessageKey };

export interface LocaleInfo {
	code: Locale;
	label: string;
	/** BCP 47 tag used for Intl date / number formatting. */
	tag: string;
}

export const LOCALES: LocaleInfo[] = [
	{ code: 'en', label: 'English', tag: 'en-US' },
	{ code: 'es', label: 'Español', tag: 'es-US' }
];

export const DEFAULT_LOCALE: Locale = 'en';

const catalogs: Record<Locale, Messages> = { en, es };
const lookupCatalogs: Record<Locale, Record<string, string>> = { en: {}, es: esLookups };

let current: Locale = DEFAULT_LOCALE;

export function isLocale(v: unknown): v is Locale {
	return v === 'en' || v === 'es';
}

export function setCoreLocale(l: Locale): void {
	current = l;
}

export function getLocale(): Locale {
	return current;
}

/** BCP 47 tag of the active locale, for `Intl` formatters. */
export function localeTag(l: Locale = current): string {
	return LOCALES.find((x) => x.code === l)?.tag ?? 'en-US';
}

export type Params = Record<string, string | number>;

function interpolate(msg: string, params?: Params): string {
	if (!params) return msg;
	return msg.replace(/\{(\w+)\}/g, (m, name: string) =>
		name in params ? String(params[name]) : m
	);
}

/** Translate a message key in the active locale. */
export function t(key: MessageKey, params?: Params): string {
	const msg = catalogs[current][key] ?? en[key] ?? key;
	return interpolate(msg, params);
}

/** Base keys that have `_one` / `_other` variants, e.g. `'repairs.count'`. */
export type PluralKey = MessageKey extends infer K
	? K extends `${infer B}_one`
		? B
		: never
	: never;

/** Count-dependent message; `{count}` is always available as a placeholder. */
export function tn(base: PluralKey, count: number, params?: Params): string {
	const key = `${base}_${count === 1 ? 'one' : 'other'}` as MessageKey;
	return t(key, { count, ...params });
}

/** Display text for a built-in lookup value stored in English. */
export function tl(value: string | null | undefined): string {
	if (value === null || value === undefined) return '';
	const table = lookupCatalogs[current];
	if (value in table) return table[value];
	const trimmed = value.trim().toLowerCase();
	for (const k of Object.keys(table)) if (k.toLowerCase() === trimmed) return table[k];
	return value;
}
