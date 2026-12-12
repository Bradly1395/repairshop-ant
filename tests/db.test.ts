/**
 * Data-layer integration tests. Runs the real migrations, seed and repositories against an
 * in-memory SQLite database using Node's built-in `node:sqlite` driver.
 *   npm run test:db
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { scryptSync, randomBytes, timingSafeEqual } from 'node:crypto';

import { initDatabase } from '../src/lib/db/init';
import type { SqlClient } from '../src/lib/db/client';
import { friendlyDbError } from '../src/lib/db/client';
import { setPasswordHasher } from '../src/lib/auth/password';
import { authenticate } from '../src/lib/auth/service';
import * as users from '../src/lib/db/repositories/users';
import * as lookups from '../src/lib/db/repositories/lookups';
import * as customers from '../src/lib/db/repositories/customers';
import * as equipment from '../src/lib/db/repositories/equipment';
import * as repairs from '../src/lib/db/repositories/repairs';
import * as fieldJobs from '../src/lib/db/repositories/fieldJobs';

function nodeClient(): SqlClient {
	const d = new DatabaseSync(':memory:');
	return {
		async select<T>(sql: string, params: unknown[] = []) {
			return d.prepare(sql).all(...(params as never[])) as T[];
		},
		async execute(sql: string, params: unknown[] = []) {
			const r = d.prepare(sql).run(...(params as never[]));
			return { rowsAffected: Number(r.changes), lastInsertId: Number(r.lastInsertRowid) };
		}
	};
}

// Stand-in for the Rust Argon2 commands.
setPasswordHasher({
	async hash(p) {
		const salt = randomBytes(16);
		return `scrypt$${salt.toString('hex')}$${scryptSync(p, salt, 32).toString('hex')}`;
	},
	async verify(p, h) {
		const [, salt, key] = h.split('$');
		if (!salt || !key) return false;
		return timingSafeEqual(scryptSync(p, Buffer.from(salt, 'hex'), 32), Buffer.from(key, 'hex'));
	}
});

await initDatabase(nodeClient());
const L = await lookups.loadAllLookups();
const st = (type: string, d: string) =>
	L.statuses.find((s) => s.status_type === type && s.description === d)!.id;
const ut = (d: string) => L.userTypes.find((u) => u.description === d)!.id;

test('seed creates lookups and a hashed admin', async () => {
	assert.equal(L.userTypes.length, 4);
	assert.ok(L.statuses.some((s) => s.status_type === 'repair'));
	assert.ok(L.equipmentTypes.length > 0 && L.jobTypes.length > 0);
	const rec = await users.getAuthRecord('admin');
	assert.ok(rec && rec.pass_hash !== 'admin123');
});

test('admin can log in; wrong password and disabled accounts are rejected', async () => {
	const u = await authenticate('ADMIN', 'admin123');
	assert.equal(u.user_type, 'Admin');
	assert.equal((u as Record<string, unknown>).pass_hash, undefined);
	await assert.rejects(authenticate('admin', 'nope'), /Invalid/);

	const id = await users.createUser(
		{ full_name: 'Tess Tech', user_name: 'tess', user_type_id: ut('Technician'), status_id: st('user', 'Disabled'), email: '', phone: null, image_url: null },
		'secret1'
	);
	await assert.rejects(authenticate('tess', 'secret1'), /disabled/);
	const t = (await users.getUser(id))!;
	await users.updateUser(id, { ...t, status_id: st('user', 'Active') });
	assert.equal((await authenticate('tess', 'secret1')).full_name, 'Tess Tech');
	await users.setPassword(id, 'newpass1');
	await assert.rejects(authenticate('tess', 'secret1'));
	assert.ok(await authenticate('tess', 'newpass1'));
	assert.ok(await users.userNameTaken('TESS'));
	assert.equal((await users.listUsers({ userTypeId: ut('Technician') })).length, 1);
});

test('status scope is enforced by triggers', async () => {
	await assert.rejects(
		users.createUser(
			{ full_name: 'X', user_name: 'x', user_type_id: ut('Reception'), status_id: st('repair', 'Received'), email: null, phone: null, image_url: null },
			'secret1'
		),
		(e) => /requires a status of type "user"/.test(friendlyDbError(e))
	);
});

test('repairs roll up parts + labor and cascade-delete parts', async () => {
	const cid = await customers.saveCustomer({ full_name: 'Acme Corp', address: null, phone: '555', email: null, contact_person: 'Bob' });
	const eid = await equipment.saveEquipment({ client_id: cid, type_id: L.equipmentTypes[0].id, make: 'Dell', model: 'XPS', serial_number: 'SN1', cpu: null, ram: null, drive: null, condition_notes: null, status_id: st('equipment', 'In Shop') });
	const rid = await repairs.saveRepair(
		{ date_opened: '2026-12-01', user_id_received: 1, user_id_repaired: null, user_id_returned: null, client_id: cid, equipment_id: eid, status_id: st('repair', 'Received'), accessories_included: 'Charger', device_password: null, initial_complaint: 'No boot', diagnosis: null, repair_details: null, labor_cost: 45.5, date_repaired: null, date_returned: null, invoice_number: null },
		[
			{ part_name: 'SSD 1TB', quantity: 1, unit_price: 89.99, total_price: 0 },
			{ part_name: 'Screws', quantity: 4, unit_price: 0.255, total_price: 999 },
			{ part_name: '  ', quantity: 1, unit_price: 5, total_price: 5 }
		]
	);
	const r = (await repairs.getRepair(rid))!;
	assert.match(r.ticket_number, /^R-\d{4}-00001$/);
	assert.equal(r.parts_cost, 91.01); // 89.99 + 1.02
	assert.equal(r.total_cost, 136.51);
	assert.equal((await repairs.getRepairParts(rid)).length, 2);
	assert.equal((await repairs.listRepairs({ search: 'xps', openOnly: true })).length, 1);
	assert.equal((await customers.listCustomers('acme'))[0].open_repairs, 1);

	await assert.rejects(customers.deleteCustomer(cid), /FOREIGN KEY/);
	await repairs.deleteRepair(rid);
	assert.equal((await repairs.getRepairParts(rid)).length, 0);
	assert.equal(await repairs.nextTicketNumber(2026), 'R-2026-00002');
});

test('field jobs save with job-scoped statuses', async () => {
	const cid = await customers.saveCustomer({ full_name: 'Field Client', address: '1 Main', phone: null, email: null, contact_person: null });
	const id = await fieldJobs.saveFieldJob({ user_id: 1, client_id: cid, job_type_id: L.jobTypes[0].id, date_opened: '2026-12-02', date_closed: null, description: 'Install', total_cost: 120, status_id: st('job', 'Scheduled'), errand_details: null, deposit: 20 });
	assert.equal((await fieldJobs.getFieldJob(id))!.status, 'Scheduled');
	await assert.rejects(fieldJobs.saveFieldJob({ ...(await fieldJobs.getFieldJob(id))!, status_id: st('user', 'Active') }, id));
	assert.equal(await lookups.usageCount('job_types', L.jobTypes[0].id), 1);
});
