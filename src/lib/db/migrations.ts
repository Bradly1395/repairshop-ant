/**
 * Versioned schema migrations.
 *
 * The applied version is tracked with SQLite's `PRAGMA user_version`. To change the schema,
 * APPEND a new migration with the next version number — never edit one that has shipped.
 */

export interface Migration {
	version: number;
	name: string;
	statements: string[];
}

/**
 * Which status scope each table's `status_id` must belong to. Used for DB triggers here and for
 * the UI's filtered status dropdowns, so the rule lives in one place.
 *
 * `job_types.status_id` uses the `job` scope: it is the default status given to new field jobs
 * of that type.
 */
export const STATUS_SCOPE_BY_TABLE = {
	users: 'user',
	repairs: 'repair',
	equipment: 'equipment',
	field_jobs: 'job',
	job_types: 'job'
} as const;

/** BEFORE INSERT/UPDATE triggers that reject a status_id from the wrong scope. */
function statusScopeTriggers(): string[] {
	const out: string[] = [];
	for (const [table, scope] of Object.entries(STATUS_SCOPE_BY_TABLE)) {
		for (const event of ['INSERT', 'UPDATE OF status_id']) {
			const tag = event === 'INSERT' ? 'ins' : 'upd';
			out.push(`
CREATE TRIGGER IF NOT EXISTS trg_${table}_status_scope_${tag}
BEFORE ${event} ON ${table}
FOR EACH ROW WHEN NEW.status_id IS NOT NULL
  AND COALESCE((SELECT status_type FROM statuses WHERE id = NEW.status_id), '') <> '${scope}'
BEGIN
  SELECT RAISE(ABORT, 'STATUS_SCOPE: ${table} requires a status of type "${scope}".');
END;`);
		}
	}
	return out;
}

export const MIGRATIONS: Migration[] = [
	{
		version: 1,
		name: 'initial_schema',
		statements: [
			`CREATE TABLE IF NOT EXISTS user_types (
				id          INTEGER PRIMARY KEY AUTOINCREMENT,
				description TEXT NOT NULL UNIQUE COLLATE NOCASE
			)`,
			`CREATE TABLE IF NOT EXISTS statuses (
				id          INTEGER PRIMARY KEY AUTOINCREMENT,
				status_type TEXT NOT NULL CHECK (status_type IN ('user','repair','equipment','job')),
				description TEXT NOT NULL COLLATE NOCASE,
				UNIQUE (status_type, description)
			)`,
			`CREATE TABLE IF NOT EXISTS equipment_types (
				id          INTEGER PRIMARY KEY AUTOINCREMENT,
				description TEXT NOT NULL UNIQUE COLLATE NOCASE
			)`,
			`CREATE TABLE IF NOT EXISTS job_types (
				id            INTEGER PRIMARY KEY AUTOINCREMENT,
				description   TEXT NOT NULL UNIQUE COLLATE NOCASE,
				initial_price REAL NOT NULL DEFAULT 0 CHECK (initial_price >= 0),
				status_id     INTEGER REFERENCES statuses(id) ON DELETE SET NULL
			)`,
			`CREATE TABLE IF NOT EXISTS users (
				id           INTEGER PRIMARY KEY AUTOINCREMENT,
				full_name    TEXT NOT NULL,
				user_name    TEXT NOT NULL UNIQUE COLLATE NOCASE,
				pass_hash    TEXT NOT NULL,
				user_type_id INTEGER NOT NULL REFERENCES user_types(id),
				status_id    INTEGER NOT NULL REFERENCES statuses(id),
				email        TEXT,
				phone        TEXT,
				image_url    TEXT,
				created_at   TEXT NOT NULL DEFAULT (datetime('now'))
			)`,
			`CREATE TABLE IF NOT EXISTS customers (
				id             INTEGER PRIMARY KEY AUTOINCREMENT,
				full_name      TEXT NOT NULL,
				address        TEXT,
				phone          TEXT,
				email          TEXT,
				contact_person TEXT
			)`,
			`CREATE TABLE IF NOT EXISTS equipment (
				id              INTEGER PRIMARY KEY AUTOINCREMENT,
				client_id       INTEGER NOT NULL REFERENCES customers(id),
				type_id         INTEGER REFERENCES equipment_types(id),
				make            TEXT,
				model           TEXT,
				serial_number   TEXT,
				cpu             TEXT,
				ram             TEXT,
				drive           TEXT,
				condition_notes TEXT,
				status_id       INTEGER REFERENCES statuses(id)
			)`,
			`CREATE TABLE IF NOT EXISTS repairs (
				id                   INTEGER PRIMARY KEY AUTOINCREMENT,
				ticket_number        TEXT NOT NULL UNIQUE,
				date_opened          TEXT NOT NULL DEFAULT (date('now')),
				user_id_received     INTEGER REFERENCES users(id),
				user_id_repaired     INTEGER REFERENCES users(id),
				user_id_returned     INTEGER REFERENCES users(id),
				client_id            INTEGER NOT NULL REFERENCES customers(id),
				equipment_id         INTEGER REFERENCES equipment(id),
				status_id            INTEGER REFERENCES statuses(id),
				accessories_included TEXT,
				device_password      TEXT,
				initial_complaint    TEXT,
				diagnosis            TEXT,
				repair_details       TEXT,
				parts_cost           REAL NOT NULL DEFAULT 0,
				labor_cost           REAL NOT NULL DEFAULT 0,
				total_cost           REAL NOT NULL DEFAULT 0,
				date_repaired        TEXT,
				date_returned        TEXT,
				invoice_number       TEXT
			)`,
			`CREATE TABLE IF NOT EXISTS repair_parts (
				id          INTEGER PRIMARY KEY AUTOINCREMENT,
				repair_id   INTEGER NOT NULL REFERENCES repairs(id) ON DELETE CASCADE,
				part_name   TEXT NOT NULL,
				quantity    REAL NOT NULL DEFAULT 1 CHECK (quantity >= 0),
				unit_price  REAL NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
				total_price REAL NOT NULL DEFAULT 0
			)`,
			`CREATE TABLE IF NOT EXISTS field_jobs (
				id             INTEGER PRIMARY KEY AUTOINCREMENT,
				user_id        INTEGER REFERENCES users(id),
				client_id      INTEGER NOT NULL REFERENCES customers(id),
				job_type_id    INTEGER REFERENCES job_types(id),
				date_opened    TEXT NOT NULL DEFAULT (date('now')),
				date_closed    TEXT,
				description    TEXT,
				total_cost     REAL NOT NULL DEFAULT 0,
				status_id      INTEGER REFERENCES statuses(id),
				errand_details TEXT,
				deposit        REAL NOT NULL DEFAULT 0
			)`,
			`CREATE INDEX IF NOT EXISTS idx_users_type        ON users(user_type_id)`,
			`CREATE INDEX IF NOT EXISTS idx_equipment_client  ON equipment(client_id)`,
			`CREATE INDEX IF NOT EXISTS idx_repairs_client    ON repairs(client_id)`,
			`CREATE INDEX IF NOT EXISTS idx_repairs_status    ON repairs(status_id)`,
			`CREATE INDEX IF NOT EXISTS idx_repairs_equipment ON repairs(equipment_id)`,
			`CREATE INDEX IF NOT EXISTS idx_parts_repair      ON repair_parts(repair_id)`,
			`CREATE INDEX IF NOT EXISTS idx_jobs_client       ON field_jobs(client_id)`,
			`CREATE INDEX IF NOT EXISTS idx_jobs_status       ON field_jobs(status_id)`,
			...statusScopeTriggers()
		]
	}
];

export const LATEST_VERSION = MIGRATIONS[MIGRATIONS.length - 1].version;
