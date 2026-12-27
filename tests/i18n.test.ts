/**
 * Localization tests:
 *  - English and Spanish catalogs stay strictly in lockstep (keys and `{placeholder}` sets).
 *  - Every built-in seeded lookup value has a Spanish translation in `esLookups`.
 *  - `t()`, `tn()`, `tl()`, date/money formatters, and shared helpers adapt to the active locale.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { en, type MessageKey } from '../src/lib/i18n/en';
import { es, esLookups } from '../src/lib/i18n/es';
import { DEFAULT_LOCALE, localeTag, setCoreLocale, t, tl, tn } from '../src/lib/i18n';
import {
	SEED_EQUIPMENT_TYPES,
	SEED_JOB_TYPES,
	SEED_STATUSES,
	SEED_USER_TYPES
} from '../src/lib/db/seed';
import { friendlyDbError } from '../src/lib/db/client';
import { validateNewPassword } from '../src/lib/auth/password';
import { equipmentLabel } from '../src/lib/db/repositories/equipment';
import { repairEquipmentLabel } from '../src/lib/db/repositories/repairs';
import { money } from '../src/lib/utils/costs';
import { fmtDate } from '../src/lib/utils/dates';

function placeholders(msg: string): string[] {
	return [...new Set([...msg.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort();
}

afterEach(() => setCoreLocale(DEFAULT_LOCALE));

describe('i18n catalogs', () => {
	it('en and es define the exact same non-empty keys and placeholder sets', () => {
		const enKeys = Object.keys(en).sort();
		const esKeys = Object.keys(es).sort();
		assert.deepEqual(esKeys, enKeys);

		for (const k of enKeys as MessageKey[]) {
			assert.ok(en[k].trim().length > 0, `empty en string for ${k}`);
			assert.ok(es[k].trim().length > 0, `empty es string for ${k}`);
			assert.deepEqual(
				placeholders(es[k]),
				placeholders(en[k]),
				`placeholder mismatch for key "${k}"`
			);
		}
	});

	it('covers every built-in seeded lookup value in esLookups', () => {
		const seeded = [
			...SEED_USER_TYPES,
			...Object.values(SEED_STATUSES).flat(),
			...SEED_EQUIPMENT_TYPES,
			...SEED_JOB_TYPES.map(([desc]) => desc)
		];
		for (const value of seeded) {
			assert.ok(value in esLookups, `missing Spanish lookup translation for "${value}"`);
			assert.ok(esLookups[value].trim().length > 0);
		}
	});
});

describe('translation helpers', () => {
	it('translates messages and interpolates placeholders in en and es', () => {
		setCoreLocale('en');
		assert.equal(t('nav.repairs'), 'Repairs');
		assert.equal(t('auth.blocked', { status: 'disabled' }), 'This account is disabled. Contact an administrator.');

		setCoreLocale('es');
		assert.equal(t('nav.repairs'), 'Reparaciones');
		assert.equal(
			t('auth.blocked', { status: 'deshabilitado' }),
			'Esta cuenta tiene estado "deshabilitado". Contacta a un administrador.'
		);
	});

	it('falls back to English / key when a message is missing', () => {
		setCoreLocale('es');
		assert.equal(t('nonexistent.key' as MessageKey), 'nonexistent.key');
	});

	it('handles _one / _other pluralization with tn()', () => {
		setCoreLocale('en');
		assert.equal(tn('repairs.count', 0), '0 tickets');
		assert.equal(tn('repairs.count', 1), '1 ticket');
		assert.equal(tn('repairs.count', 5), '5 tickets');

		setCoreLocale('es');
		assert.equal(tn('repairs.count', 0), '0 órdenes');
		assert.equal(tn('repairs.count', 1), '1 orden');
		assert.equal(tn('repairs.count', 5), '5 órdenes');
		assert.equal(
			tn('jobs.summary', 1, { billed: '$100.00', outstanding: '$20.00' }),
			'1 trabajo · $100.00 facturado · $20.00 pendiente'
		);
	});

	it('translates built-in lookup values with tl() and passes custom values through', () => {
		setCoreLocale('en');
		assert.equal(tl('Awaiting Parts'), 'Awaiting Parts');
		assert.equal(tl(null), '');

		setCoreLocale('es');
		assert.equal(tl('Awaiting Parts'), 'Esperando piezas');
		assert.equal(tl('awaiting parts'), 'Esperando piezas');
		assert.equal(tl('Custom Shop Status'), 'Custom Shop Status');
		assert.equal(tl(undefined), '');
	});

	it('formats dates, currency, errors, and device labels for the active locale', () => {
		setCoreLocale('en');
		assert.equal(localeTag(), 'en-US');
		assert.equal(money(1234.5), '$1,234.50');
		assert.match(fmtDate('2026-12-05'), /Dec.*05.*2026/);
		assert.equal(
			equipmentLabel({ type: 'Laptop', make: 'Dell', model: 'XPS', serial_number: 'SN1' }),
			'Laptop · Dell XPS (S/N: SN1)'
		);
		assert.equal(
			repairEquipmentLabel({ equipment_type: 'Laptop', equipment_label: 'Dell XPS' }),
			'Laptop · Dell XPS'
		);

		setCoreLocale('es');
		assert.equal(localeTag(), 'es-US');
		assert.equal(money(1234.5), '$1,234.50');
		assert.match(fmtDate('2026-12-05'), /dic/i);
		assert.equal(validateNewPassword('123', '123'), 'La contraseña debe tener al menos 6 caracteres.');
		assert.equal(
			friendlyDbError(new Error('STATUS_SCOPE: repairs requires a status of type "repair".')),
			'repairs requiere un estado de tipo "repair".'
		);
		assert.equal(
			equipmentLabel({ type: 'Laptop', make: 'Dell', model: 'XPS', serial_number: 'SN1' }),
			'Portátil · Dell XPS (N/S: SN1)'
		);
		assert.equal(
			repairEquipmentLabel({ equipment_type: 'Laptop', equipment_label: 'Dell XPS' }),
			'Portátil · Dell XPS'
		);
	});
});
