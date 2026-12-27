/** Local-date helpers (stored as ISO `YYYY-MM-DD` text in SQLite). */
import { localeTag } from '../i18n';

const formatters = new Map<string, Intl.DateTimeFormat>();

export function today(): string {
	const d = new Date();
	const p = (n: number) => String(n).padStart(2, '0');
	return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function fmtDate(v: string | null | undefined): string {
	if (!v) return '—';
	const d = new Date(v.length === 10 ? `${v}T00:00:00` : v.replace(' ', 'T'));
	if (Number.isNaN(d.getTime())) return v;
	const tag = localeTag();
	let f = formatters.get(tag);
	if (!f) {
		f = new Intl.DateTimeFormat(tag, { year: 'numeric', month: 'short', day: '2-digit' });
		formatters.set(tag, f);
	}
	return f.format(d);
}
