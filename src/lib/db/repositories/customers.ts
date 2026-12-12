import { db, nn, selectOne } from '../client';
import type { Customer, CustomerListItem, Id, Input } from '../../types';

export async function listCustomers(search = ''): Promise<CustomerListItem[]> {
	const q = `%${search.trim()}%`;
	return db().select<CustomerListItem>(
		`SELECT c.*,
		   (SELECT COUNT(*) FROM equipment e WHERE e.client_id = c.id) AS equipment_count,
		   (SELECT COUNT(*) FROM repairs r LEFT JOIN statuses s ON s.id = r.status_id
		     WHERE r.client_id = c.id AND COALESCE(s.description,'') NOT IN ('Returned','Cancelled')) AS open_repairs
		 FROM customers c
		 WHERE ? = '%%' OR c.full_name LIKE ? OR c.phone LIKE ? OR c.email LIKE ? OR c.contact_person LIKE ?
		 ORDER BY c.full_name`,
		[q, q, q, q, q]
	);
}

/** Lightweight list for dropdowns. */
export function listCustomerOptions(): Promise<Pick<Customer, 'id' | 'full_name' | 'phone'>[]> {
	return db().select('SELECT id, full_name, phone FROM customers ORDER BY full_name');
}

export function getCustomer(id: Id): Promise<Customer | null> {
	return selectOne<Customer>('SELECT * FROM customers WHERE id = ?', [id]);
}

export async function saveCustomer(c: Input<Customer>, id?: Id): Promise<Id> {
	const params = [c.full_name.trim(), nn(c.address), nn(c.phone), nn(c.email), nn(c.contact_person)];
	if (id) {
		await db().execute(
			'UPDATE customers SET full_name = ?, address = ?, phone = ?, email = ?, contact_person = ? WHERE id = ?',
			[...params, id]
		);
		return id;
	}
	return (
		await db().execute(
			'INSERT INTO customers (full_name, address, phone, email, contact_person) VALUES (?, ?, ?, ?, ?)',
			params
		)
	).lastInsertId;
}

/** Fails with a FK error if the customer still has equipment, repairs or field jobs. */
export async function deleteCustomer(id: Id): Promise<void> {
	await db().execute('DELETE FROM customers WHERE id = ?', [id]);
}
