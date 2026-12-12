/**
 * First-run seed data. Each block only runs when its table is empty, so lookups an admin
 * deletes or renames later are never resurrected on the next launch.
 */
import { db, scalar } from './client';
import { hashPassword } from '../auth/password';
import type { StatusType } from '../types';

export const SEED_USER_TYPES = ['Admin', 'Technician', 'Reception', 'Field Agent'];

export const SEED_STATUSES: Record<StatusType, string[]> = {
	user: ['Active', 'Inactive', 'Disabled'],
	repair: [
		'Received',
		'Diagnosing',
		'Awaiting Parts',
		'In Repair',
		'Ready for Pickup',
		'Returned',
		'Cancelled'
	],
	equipment: ['In Shop', 'With Customer', 'Retired'],
	job: ['Scheduled', 'In Progress', 'Completed', 'Cancelled']
};

export const SEED_EQUIPMENT_TYPES = [
	'Desktop',
	'Laptop',
	'All-in-One',
	'Server',
	'Printer',
	'Monitor',
	'Tablet',
	'Networking',
	'Other'
];

/** [description, initial_price] — default status is the job scope's "Scheduled". */
export const SEED_JOB_TYPES: [string, number][] = [
	['On-site Diagnostic', 65],
	['Network Setup', 120],
	['Printer Installation', 50],
	['Hardware Installation', 80],
	['Device Pickup / Delivery', 35]
];

/** Default administrator. The password must be changed after first login. */
export const DEFAULT_ADMIN = {
	full_name: 'System Administrator',
	user_name: 'admin',
	password: 'admin123'
};

async function isEmpty(table: string): Promise<boolean> {
	return ((await scalar<number>(`SELECT COUNT(*) AS n FROM ${table}`)) ?? 0) === 0;
}

export async function seedDatabase(): Promise<void> {
	const c = db();

	if (await isEmpty('user_types')) {
		for (const d of SEED_USER_TYPES)
			await c.execute('INSERT INTO user_types (description) VALUES (?)', [d]);
	}

	if (await isEmpty('statuses')) {
		for (const [type, list] of Object.entries(SEED_STATUSES))
			for (const d of list)
				await c.execute('INSERT INTO statuses (status_type, description) VALUES (?, ?)', [type, d]);
	}

	if (await isEmpty('equipment_types')) {
		for (const d of SEED_EQUIPMENT_TYPES)
			await c.execute('INSERT INTO equipment_types (description) VALUES (?)', [d]);
	}

	if (await isEmpty('job_types')) {
		const scheduled = await scalar<number>(
			"SELECT id FROM statuses WHERE status_type = 'job' ORDER BY id LIMIT 1"
		);
		for (const [d, price] of SEED_JOB_TYPES)
			await c.execute(
				'INSERT INTO job_types (description, initial_price, status_id) VALUES (?, ?, ?)',
				[d, price, scheduled]
			);
	}

	if (await isEmpty('users')) {
		const adminType = await scalar<number>(
			"SELECT id FROM user_types WHERE description = 'Admin' LIMIT 1"
		);
		const active = await scalar<number>(
			"SELECT id FROM statuses WHERE status_type = 'user' AND description = 'Active' LIMIT 1"
		);
		if (adminType == null || active == null)
			throw new Error('Cannot seed admin: missing "Admin" user type or "Active" user status.');
		const hash = await hashPassword(DEFAULT_ADMIN.password);
		await c.execute(
			`INSERT INTO users (full_name, user_name, pass_hash, user_type_id, status_id)
			 VALUES (?, ?, ?, ?, ?)`,
			[DEFAULT_ADMIN.full_name, DEFAULT_ADMIN.user_name, hash, adminType, active]
		);
	}
}

/**
 * Lookup values referenced by name in app logic (login gate, admin checks, open-ticket filter).
 * The Settings view prevents renaming or deleting these.
 */
export const SYSTEM_VALUES: { userTypes: string[]; statuses: Record<StatusType, string[]> } = {
	userTypes: ['Admin'],
	statuses: { user: ['Active'], repair: ['Returned', 'Cancelled'], equipment: [], job: [] }
};
