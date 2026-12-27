/**
 * TypeScript models for every SQLite table plus the joined view models used by the UI.
 * Row interfaces mirror the schema in `src/lib/db/migrations.ts` 1:1 (snake_case columns).
 */

export type Id = number;

/** The four scopes a status can belong to. Status dropdowns are always filtered by one of these. */
export type StatusType = 'user' | 'repair' | 'equipment' | 'job';
export const STATUS_TYPES: readonly StatusType[] = ['user', 'repair', 'equipment', 'job'] as const;

// ───────────────────────── Lookup tables ─────────────────────────

export interface UserType {
	id: Id;
	description: string;
}

export interface Status {
	id: Id;
	status_type: StatusType;
	description: string;
}

export interface EquipmentType {
	id: Id;
	description: string;
}

export interface JobType {
	id: Id;
	description: string;
	initial_price: number;
	status_id: Id | null;
}

// ───────────────────────── Core tables ─────────────────────────

export interface User {
	id: Id;
	full_name: string;
	user_name: string;
	pass_hash: string;
	user_type_id: Id;
	status_id: Id;
	email: string | null;
	phone: string | null;
	image_url: string | null;
	created_at: string;
}

export interface Customer {
	id: Id;
	full_name: string;
	address: string | null;
	phone: string | null;
	email: string | null;
	contact_person: string | null;
}

export interface Equipment {
	id: Id;
	client_id: Id;
	type_id: Id | null;
	make: string | null;
	model: string | null;
	serial_number: string | null;
	cpu: string | null;
	ram: string | null;
	drive: string | null;
	condition_notes: string | null;
	status_id: Id | null;
}

export interface Repair {
	id: Id;
	ticket_number: string;
	date_opened: string;
	user_id_received: Id | null;
	user_id_repaired: Id | null;
	user_id_returned: Id | null;
	client_id: Id;
	equipment_id: Id | null;
	status_id: Id | null;
	accessories_included: string | null;
	device_password: string | null;
	initial_complaint: string | null;
	diagnosis: string | null;
	repair_details: string | null;
	parts_cost: number;
	labor_cost: number;
	total_cost: number;
	date_repaired: string | null;
	date_returned: string | null;
	invoice_number: string | null;
}

export interface RepairPart {
	id: Id;
	repair_id: Id;
	part_name: string;
	quantity: number;
	unit_price: number;
	total_price: number;
}

export interface FieldJob {
	id: Id;
	user_id: Id | null;
	client_id: Id;
	job_type_id: Id | null;
	date_opened: string;
	date_closed: string | null;
	description: string | null;
	total_cost: number;
	status_id: Id | null;
	errand_details: string | null;
	deposit: number;
}

// ───────────────────────── Input / view models ─────────────────────────

/** Fields accepted when creating/updating a row (no id, no server-generated columns). */
export type Input<T> = Omit<T, 'id'>;

/** A user as shown in the UI — never carries the password hash. */
export type SafeUser = Omit<User, 'pass_hash'> & {
	user_type: string;
	status: string;
};

export type UserInput = Omit<User, 'id' | 'pass_hash' | 'created_at'>;

export interface CustomerListItem extends Customer {
	equipment_count: number;
	open_repairs: number;
}

export interface EquipmentListItem extends Equipment {
	client_name: string;
	type: string | null;
	status: string | null;
}

export interface RepairListItem extends Repair {
	client_name: string;
	client_phone: string | null;
	equipment_type: string | null;
	equipment_label: string | null;
	status: string | null;
	received_by: string | null;
	repaired_by: string | null;
	returned_by: string | null;
}

/** A line item while being edited — `id` is absent for new rows. */
export interface RepairPartDraft {
	id?: Id;
	part_name: string;
	quantity: number;
	unit_price: number;
	total_price: number;
}

export interface RepairInput extends Omit<Repair, 'id' | 'ticket_number' | 'parts_cost' | 'total_cost'> {
	ticket_number?: string;
}

export interface FieldJobListItem extends FieldJob {
	client_name: string;
	agent_name: string | null;
	job_type: string | null;
	status: string | null;
}

export interface JobTypeListItem extends JobType {
	status: string | null;
}

/** All lookup tables, loaded once and cached in the lookups store. */
export interface Lookups {
	userTypes: UserType[];
	statuses: Status[];
	equipmentTypes: EquipmentType[];
	jobTypes: JobType[];
}
