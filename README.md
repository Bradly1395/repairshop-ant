# RepairDesk — PC Repair Shop Management

Windows desktop app built with **Tauri v2**, **SvelteKit** (SPA via `adapter-static`, TypeScript, Svelte 5 runes) and **SQLite**. Passwords are hashed with **Argon2id**.

The same frontend also runs in a regular web browser. The platform is detected at runtime:

| | Tauri desktop shell | Web browser |
|---|---|---|
| Database | `tauri-plugin-sql` → `repairshop.db` file | sql.js (SQLite WASM), persisted to IndexedDB |
| Password hashing | Rust `argon2` command | `hash-wasm` Argon2id (same params & PHC format) |
| Where data lives | `%APPDATA%\com.repairshop.desk\` | This browser profile only (Settings → *Download database backup*) |

Hashes are interchangeable, and a browser backup is a normal SQLite file.

## Run / build

```bash
npm install
npm run dev              # browser mode at http://localhost:1420
npm run tauri dev        # desktop app with hot reload
npm run tauri build      # Windows installers (NSIS + MSI) in src-tauri/target/release/bundle
npm run check            # svelte-check / TypeScript
npm run test:db          # data-layer suite on node:sqlite AND sql.js, plus Argon2 Rust/WASM compat
cd src-tauri && cargo test   # Argon2 hashing tests
```

Windows build prerequisites: Rust (MSVC toolchain), Node 20+, WebView2 (preinstalled on Windows 10/11).

**First sign-in:** `admin` / `admin123`. Change it right away under User Management → Reset password.

The database is `repairshop.db` in the app config dir (`%APPDATA%\com.repairshop.desk\`).

## Layout

```
src/
  lib/
    platform.ts    isTauri() / currentPlatform(): the one place platform is detected
    db/            client.ts (driver-agnostic SqlClient), connect.ts (picks backend),
                   tauri-client.ts, sqljs-client.ts + browser-client.ts (IndexedDB), migrations.ts,
                   seed.ts, init.ts, repositories/*.ts (all SQL lives here)
    auth/          password.ts (picks Rust or WASM Argon2), argon2-wasm.ts, service.ts (login + status gate)
    types/         interfaces for every table + joined view models
    stores/        session, lookups cache, per-view filters, ui (toasts/confirm)
    components/    Drawer, Modal, DataTable, StatusBadge, FilterPills, IdSelect, StatusSelect,
                   LineItemEditor, WorkOrderPrint, *Form components, RepairEditor, Sidebar…
    utils/         costs.ts (line totals and cost roll-up), dates.ts, format.ts
  routes/          thin pages: repairs, field-jobs, customers, equipment, users, settings
src-tauri/         Rust: SQL plugin + hash_password / verify_password commands
tests/             suite.ts (shared), db.node.test.ts, db.sqljs.test.ts, argon2.test.ts
```

## Making changes

- **Schema change:** add a new entry at the end of `MIGRATIONS` in `src/lib/db/migrations.ts` with the next version number. Don't edit migrations that have already shipped. The applied version is tracked in `PRAGMA user_version`.
- **New status scope rule:** `STATUS_SCOPE_BY_TABLE` drives the DB triggers. UI dropdowns use `<StatusSelect type="…">`.
- **New view:** add a route folder and add an entry to `src/lib/nav.ts`.
- **System lookup values** (`Admin`, user status `Active`, repair statuses `Returned` / `Cancelled`) are matched by name in app logic, so Settings locks them. They're listed in `SYSTEM_VALUES` in `seed.ts`.

## Notes

- Foreign keys are on (`PRAGMA foreign_keys = ON`, which is also the sqlx default). Deleting a record that is still referenced returns a readable error. `repair_parts` cascade-delete with their repair.
- Only users whose status is `Active` can sign in. User Management and Lookups are Admin-only. The app won't let you deactivate your own account or remove the last active Admin.
- `job_types.status_id` uses the `job` scope and is the default status for new field jobs of that type.
- Browser mode: use one tab at a time. Each tab keeps its own in-memory copy, and the last one to save overwrites the others.
- Multi-statement saves (a repair plus its parts) run as sequential statements, not inside a SQL transaction, because `tauri-plugin-sql` uses a connection pool. Costs are recomputed on every save.
