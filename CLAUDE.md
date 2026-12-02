# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What is SeeKi?

A read-only, spreadsheet-like database viewer for casual (non-technical) users. Single Rust binary with embedded frontend assets. Currently supports PostgreSQL. SQLite comes in v0.2.

Key design principle: **no visible SQL anywhere**. Users interact through a spreadsheet-like grid with click-to-sort, search, and filtering.

## Build & Run

```bash
# Build (debug)
cargo build

# Build (release — embeds frontend assets via rust-embed)
cargo build --release

# Run (requires seeki.toml in CWD or ~/.config/seeki/config.toml)
cargo run

# Check without building (faster iteration)
cargo check

# Run tests
cargo test

# Run a single test
cargo test <test_name>

# Clippy
cargo clippy
```

The server listens on `http://127.0.0.1:3141` by default (configurable in `seeki.toml`).

## Configuration

SeeKi loads config from `seeki.toml` (CWD) or `~/.config/seeki/config.toml`. See `seeki.toml.example` for the format. `.gitignore` lists the config file, because it contains DB credentials.

## Architecture

```
src/
├── main.rs          # Entry point: config → DB pool → axum Router → serve
├── config.rs        # TOML config loading (AppConfig, DatabaseConfig, DatabaseKind enum)
├── api/mod.rs       # Axum routes under /api (tables, columns, rows, views)
├── api/views.rs     # View CRUD + preview + rows endpoints under /api/views
├── db/mod.rs        # DatabasePool enum (dispatch layer) + shared types (TableInfo, ColumnInfo, QueryResult)
├── db/postgres.rs   # PostgreSQL-specific queries (schema introspection, paginated row fetching, view SQL planning)
├── store/mod.rs     # Local SQLite store (preferences, saved views)
├── store/views.rs   # Saved view CRUD (create, read, update, delete) in local SQLite
└── auth/mod.rs      # Placeholder — auth not yet implemented
```

**Data flow**: HTTP request → `api/` handler → `DatabasePool` dispatch → engine-specific module (e.g. `postgres.rs`) → JSON response.

**Views data flow**: View CRUD → `api/views.rs` → `store/views.rs` (SQLite). View row queries → `api/views.rs` → `db/postgres.rs` (builds JOIN + GROUP BY SQL from the stored definition, executes against PostgreSQL).

**Adding a new database engine**: Add a `db/<engine>.rs` implementing the same functions as `postgres.rs` (`list_tables`, `get_columns`, `query_rows`), add a variant to `DatabasePool` and `DatabaseKind`, wire up the match arms.

**Frontend**: Svelte 5 + RevoGrid in `frontend/`. `rust-embed` embeds the assets into the binary for single-binary deployment. Key components: `App.svelte` (main shell), `ViewBuilder.svelte` (custom view builder), `ViewList.svelte` (sidebar view list), `ColumnPicker.svelte` (column selection dialog), `DataGrid.svelte`, `ActionDock.svelte`, `StatusBar.svelte`.

## SQL Injection Prevention

The code validates table and column names (alphanumeric + underscore only) before string interpolation into SQL. Actual values use parameterized queries via sqlx. Maintain this pattern. Never interpolate user-supplied values into SQL strings.

## GitHub Automation

The kTemplate `issue-branch-handler.yml` workflow makes the branch and a draft PR when an issue gets the `start` label. The issue also needs a type label (epic/feature/task/bug/hotfix). Branch naming follows `<prefix>/<issue-number>-<sanitized-title>`. Child issues branch from their parent issue's branch when one exists.

## Rust Edition

Uses Rust edition **2024** (`Cargo.toml`). This requires rustc 1.85+.
