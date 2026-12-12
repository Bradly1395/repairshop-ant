/** Local-date helpers (stored as ISO `YYYY-MM-DD` text in SQLite). */

export function today(): string {
	const d = new Date();
	const p = (n: number) => String(n).padStart(2, '0');
	return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function fmtDate(v: string | null | undefined): string {
	if (!v) return '—';
	const d = new Date(v.length === 10 ? `${v}T00:00:00` : v.replace(' ', 'T'));
	if (Number.isNaN(d.getTime())) return v;
	return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: '2-digit' });
}
