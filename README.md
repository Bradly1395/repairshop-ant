# RepairDesk — PC Repair Shop Management

Windows desktop app built with **Tauri v2**, **SvelteKit** (SPA via `adapter-static`, TypeScript, Svelte 5 runes) and **SQLite** (`tauri-plugin-sql`). Passwords are hashed with **Argon2id** in Rust.

## Run / build

```bash
npm install
npm run tauri dev        # desktop app with hot reload
npm run tauri build      # Windows installers (NSIS + MSI) in src-tauri/target/release/bundle
npm run check            # svelte-check / TypeScript
npm test                 # data-layer + i18n tests (node:sqlite, in-memory)
npm run test:db          # data-layer integration tests only
cd src-tauri && cargo test   # Argon2 hashing tests
```

Windows build prerequisites: Rust (MSVC toolchain), Node 20+, WebView2 (preinstalled on Windows 10/11).

**First sign-in:** `admin` / `admin123`. Change it right away under User Management → Reset password.

The database is `repairshop.db` in the app config dir (`%APPDATA%\com.repairshop.desk\`).

## Layout

```
src/
  lib/
    db/            client.ts (driver-agnostic SqlClient), tauri-client.ts, migrations.ts,
                   seed.ts, init.ts, repositories/*.ts (all SQL lives here)
    auth/          password.ts (Argon2 via Rust invoke), service.ts (login + status gate)
    i18n/          index.ts (t/tn/tl core), locale.svelte.ts (reactive store + persistence),
                   en.ts (canonical English catalog), es.ts (Spanish catalog + lookup map)
    types/         interfaces for every table + joined view models
    stores/        session, lookups cache, per-view filters, ui (toasts/confirm)
    components/    Drawer, Modal, DataTable, StatusBadge, FilterPills, IdSelect, StatusSelect,
                   LanguageSwitcher, LineItemEditor, WorkOrderPrint, *Form components,
                   RepairEditor, Sidebar…
    utils/         costs.ts (line totals and cost roll-up), dates.ts, format.ts
  routes/          thin pages: repairs, field-jobs, customers, equipment, users, settings
src-tauri/         Rust: SQL plugin + hash_password / verify_password commands
tests/             db.test.ts (migrations, seed, auth, scope triggers, cost roll-up) and
                   i18n.test.ts (catalog parity, placeholder matching, lookup coverage)
```

## Making changes

- **Schema change:** add a new entry at the end of `MIGRATIONS` in `src/lib/db/migrations.ts` with the next version number. Don't edit migrations that have already shipped. The applied version is tracked in `PRAGMA user_version`.
- **New status scope rule:** `STATUS_SCOPE_BY_TABLE` drives the DB triggers. UI dropdowns use `<StatusSelect type="…">`.
- **New view:** add a route folder and add an entry to `src/lib/nav.ts`.
- **System lookup values** (`Admin`, user status `Active`, repair statuses `Returned` / `Cancelled`) are matched by name in app logic, so Settings locks them. They're listed in `SYSTEM_VALUES` in `seed.ts`.
- **Localization (English & Spanish):** UI strings live in `src/lib/i18n/en.ts` (source of truth for keys) and `src/lib/i18n/es.ts` (typed as `Messages`, so missing keys fail `npm run check` and `npm test`). Built-in lookup values (statuses, user/equipment/job types) are always stored in English in SQLite and translated on display via `tl()` / `esLookups`; custom lookup entries render as typed. The active locale is chosen from the **EN | ES** switcher on the login screen or sidebar, persisted in `localStorage` (`repairdesk.locale`), and applied to dates and currency formatting. To add another language, create `src/lib/i18n/<code>.ts` implementing `Messages` and register it in `LOCALES` / `catalogs` in `src/lib/i18n/index.ts`.

## Notes

- Foreign keys are on (`PRAGMA foreign_keys = ON`, which is also the sqlx default). Deleting a record that is still referenced returns a readable error. `repair_parts` cascade-delete with their repair.
- Only users whose status is `Active` can sign in. User Management and Lookups are Admin-only. The app won't let you deactivate your own account or remove the last active Admin.
- `job_types.status_id` uses the `job` scope and is the default status for new field jobs of that type.
- Multi-statement saves (a repair plus its parts) run as sequential statements, not inside a SQL transaction, because `tauri-plugin-sql` uses a connection pool. Costs are recomputed on every save.
