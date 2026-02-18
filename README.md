# Gmail Auto Clean

Automate Gmail cleanup using rules from a Google Sheet.

## Why
Manual inbox cleanup wastes time. This script applies sender-based retention rules on a schedule.

## Specs (summary)
- Rules come from a Google Sheet with columns:
  - `sender`
  - `days`
  - `scope` (`unread` | `read` | `all`)
- Defaults:
  - `days = 3`
  - `scope = unread`
- Safety controls:
  - Optional skip important threads
  - Optional skip starred threads
- Reliability controls:
  - Runtime guard for Apps Script trigger limits
  - Resume pointer across runs (`PropertiesService`)

See full spec: [SPECS.md](./SPECS.md)

## How it works
1. `cleanBySheetRules()` loads script configuration from **Script Properties**.
2. It reads rule rows from the configured sheet tab.
3. For each sender rule, it runs Gmail query batches and trashes matching threads.
4. If runtime budget is near limit, it stores progress (`resume_sender_idx`) and exits.
5. Next trigger run resumes from where it stopped.

Core source file: [`gmail-auto-clean.gs`](./gmail-auto-clean.gs)

## Installation

### 1) Create Apps Script project
1. Go to `https://script.google.com`
2. Create a new project (e.g. `gmail-auto-clean`)
3. Paste contents of `gmail-auto-clean.gs` into `Code.gs`
4. Save

### 2) Prepare Google Sheet
Create a sheet with headers in row 1:

| sender | days | scope |
|---|---:|---|
| updates@example.com | 3 | unread |
| newsletter@example.com | 7 | all |

Notes:
- Empty `days` uses default (`3`).
- Invalid/empty `scope` uses default (`unread`).

### 3) Configure Script Properties
In Apps Script:
- **Project Settings** → **Script properties**

Set:
- `SHEET_ID` = your sheet ID (required)
- `TAB_NAME` = sheet tab name (optional, default `Sheet1`)
- `DEFAULT_DAYS` = `3` (optional)
- `DEFAULT_SCOPE` = `unread` (optional)
- `SKIP_IMPORTANT` = `true` (optional)
- `SKIP_STARRED` = `true` (optional)
- `DRY_RUN` = `false` (optional)
- `MAX_RUNTIME_MS` = `320000` (optional)
- `MAX_THREADS_PER_SENDER_PER_RUN` = `50` (optional)

### 4) Authorize once
1. Select function `cleanBySheetRules`
2. Click **Run**
3. Approve permissions

## Schedule (daily)
1. In Apps Script, open **Triggers**
2. **Add Trigger**
3. Function: `cleanBySheetRules`
4. Event source: **Time-driven**
5. Frequency: **Daily**
6. Pick your preferred hour

## Security / privacy
- Do **not** hardcode sheet IDs or credentials in source.
- Keep sensitive values in Script Properties.
- Use `DRY_RUN=true` first to validate behavior before deleting mail.

## Repository files
- `gmail-auto-clean.gs` — Apps Script implementation
- `SPECS.md` — project spec
- `TASKS.md` — task tracking
- `.env.local.example` — local reference template (non-secret)

## How to use
- Update rows in your sheet (`sender`, `days`, `scope`).
- Scheduled trigger runs cleanup automatically.
- Use execution logs in Apps Script for diagnostics.
