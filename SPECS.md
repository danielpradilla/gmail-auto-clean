# SPECS.md

## Project
Gmail Auto Clean

## Goal
Automatically clean Gmail messages using configurable rules from a Google Sheet.

## Core Requirements
1. Rules are read from a sheet with columns:
   - `sender`
   - `days`
   - `scope` (`unread` | `read` | `all`)
2. Defaults:
   - `days = 3` if missing/invalid
   - `scope = unread` if missing/invalid
3. Safety:
   - Skip important threads (configurable)
   - Skip starred threads (configurable)
4. Reliability:
   - Time-trigger friendly
   - Runtime guard to avoid Apps Script timeout
   - Resume pointer using `PropertiesService`
5. Privacy:
   - No hardcoded sheet IDs or credentials in repo

## Non-Goals
- No direct credential storage in source control
- No bulk mailbox export

## Configuration
Configuration is provided through Script Properties:
- `SHEET_ID` (required)
- `TAB_NAME` (optional; default `Sheet1`)
- `DEFAULT_DAYS` (optional; default `3`)
- `DEFAULT_SCOPE` (optional; default `unread`)
- `MAX_THREADS_PER_SENDER_PER_RUN` (optional; default `50`)
- `MAX_RUNTIME_MS` (optional; default `320000`)
- `SKIP_IMPORTANT` (optional; default `true`)
- `SKIP_STARRED` (optional; default `true`)
- `DRY_RUN` (optional; default `false`)

## Execution Model
- Main function: `cleanBySheetRules`
- Designed for daily time-driven trigger
- Partial progress continues on next run when runtime budget is hit
