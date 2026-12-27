/**
 * Reactive locale state for the UI. The root layout wraps the app in `{#key localeStore.locale}`,
 * so every `t()` / `fmtDate()` / `money()` call re-renders when the language changes.
 */
import { DEFAULT_LOCALE, isLocale, setCoreLocale, type Locale } from './index';

const STORAGE_KEY = 'repairdesk.locale';

function detect(): Locale {
	try {
		const saved = localStorage.getItem(STORAGE_KEY);
		if (isLocale(saved)) return saved;
	} catch {
		/* storage unavailable */
	}
	if (typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('es')) return 'es';
	return DEFAULT_LOCALE;
}

function apply(l: Locale): void {
	setCoreLocale(l);
	if (typeof document !== 'undefined') document.documentElement.lang = l;
}

class LocaleStore {
	locale = $state<Locale>(DEFAULT_LOCALE);

	/** Read the saved / browser preference. Call once on startup (client side). */
	init(): void {
		this.locale = detect();
		apply(this.locale);
	}

	set(l: Locale): void {
		apply(l);
		this.locale = l;
		try {
			localStorage.setItem(STORAGE_KEY, l);
		} catch {
			/* storage unavailable */
		}
	}
}

export const localeStore = new LocaleStore();
