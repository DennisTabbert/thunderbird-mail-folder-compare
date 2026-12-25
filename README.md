🇬🇧 English · 🇩🇪 [Deutsch](README.de.md)

# MailFolder Compare

**MailFolder Compare** is a free, open-source Mozilla Thunderbird extension (MPL 2.0) built for IMAP migrations and clean mail folders. It tells you directly inside Thunderbird whether mismatched folder counts are caused by missing messages or simply duplicates — entirely locally, with no external services or telemetry.

Current release: **v1.1.0** (Thunderbird 153+ / ESR, automatic English and German UI supporting light and dark themes).

## Features

- **Direct Folder Comparison (0.2.0 / 0.2.1):** Compare any two folders directly across accounts without exporting CSV files first. Local message IDs, IMAP UIDs, labels, and read flags are never used for matching.
- **Report Overview & Filtered CSV Export (0.3.0):** Summary counts for all categories, clickable deviation breakdown by sent year (UTC), live search (subject, sender, Message-ID), category and year filters, sorting, and a 15-column CSV export of the filtered view.
- **Copy-Only Diff Sync (0.4.0 / 0.4.1):** Selectively **copy** clearly missing messages in either direction with preview, explicit confirmation, optional `messagesMove` permission, configurable batch sizes, retries, cancellation, and automatic re-comparison.
- **Duplicate Finder & Trash Cleanup (0.5.0):** Standalone single-folder duplicate scan with automatic local **SHA-256 verification** of message bodies and attachments for candidate duplicates, three safety tiers, reusable filtering/sorting/CSV export, and controlled moving of selected duplicates directly to the account's **Trash** folder. At least one copy per group always stays in the folder; messages are never permanently deleted.
- **Single-Folder CSV Export (0.1.0):** Export message metadata from a single folder as UTF-8 CSV (12 columns, formula-injection protection, configurable delimiter, no message bodies or attachment files).

## Screenshots

*(Anonymized account labels; message subjects redacted.)*

### Folder Context Menu
![Folder context menu](docs/screenshots/context-menu.png)

### Compare Folders Overview
![Compare folders overview](docs/screenshots/compare-folders.png)

### Find and Clean Up Duplicates
![Find and clean up duplicates](docs/screenshots/find-duplicates.png)

### Export Message Index
![Export message index](docs/screenshots/export-index.png)

## Installation

1. **Thunderbird Add-ons (ATN):** Install directly from [Thunderbird Add-ons](https://addons.thunderbird.net/addon/mailfolder-compare/).
2. **Manual installation (GitHub Releases):** Download `MailFolderCompare-1.1.0.xpi` from [GitHub Releases](https://github.com/DennisTabbert/thunderbird-mail-folder-compare/releases) (or build it locally, see below). In Thunderbird 153 or later, open the Add-ons Manager, click the gear icon → **Install Add-on From File…**, and select the `.xpi` file.
3. **Upgrading from early dev builds:** Starting with `v0.4.1`, the permanent add-on ID is `mailfolder-compare@tabbert.dev`. If you previously installed an internal build using `mailfolder-compare@addons.invalid`, remove it once before installing the new `.xpi`.

For quick development testing, you can also load `src/manifest.json` temporarily via `about:debugging` (**Load Temporary Add-on…**). Keep only one copy loaded at a time.

## Usage

### 1. Compare Folders & Copy Missing Messages

1. Wait until both folders are fully synced. Right-click a folder and select **MailFolder Compare → Compare folders**.
2. Review the preselected source, choose the target folder, and click **Start comparison**. Subfolders are compared individually; virtual folders and account roots are excluded.
3. Narrow down results using summary cards, clickable year bars (UTC), search, category/year filters, and sorting. **All differences** intentionally omits duplicate groups so no partial groups are shown.
4. Click **Save report as CSV…** to save the filtered selection locally as UTF-8 CSV (BOM, CRLF, 15 columns, semicolon/comma/tab). Group IDs are assigned before filtering. Default filename: `compare_<Source>_<Target>_<YYYYMMDD-HHmm>.csv`.
5. **Copy missing messages:** Only messages found exclusively on one side (**Found only in source** / **Found only in target**) have checkboxes. Click **Preview copy…**, review direction, count, **Batch size** (default: 10), and **Retries** (default: 2), tick the confirmation checkbox, and click **Copy now**. Thunderbird asks once for the optional `messagesMove` permission when needed. After copying finishes, both folders are automatically re-compared.

### 2. Find Duplicates & Move Copies to Trash

1. Right-click a single folder and select **MailFolder Compare → Find duplicates**.
2. Click **Find duplicates**. For candidate duplicates only, the extension automatically computes local SHA-256 hashes of decoded text bodies and attachment bytes using the Web Crypto API. Unique messages are never downloaded or hashed.
3. Each group is classified into one of three safety tiers:
   - **Identical:** Matching Message-ID, metadata, text body, and attachment checksums (SHA-256).
   - **Likely identical:** Matching Message-ID and metadata, but content or attachments could not be fully verified (e.g., headers-only or encrypted messages).
   - **Uncertain:** Differing content/attachments, conflicting metadata, or missing/different Message-ID.
4. Use search, tier/year filters, sorting, and **Save report as CSV…** (13 columns with `keep`, `duplicate`, or `review`) to inspect or export the findings.
5. Select extra copies individually or use **Select identical copies** / **Select uncertain copies**. **Uncertain** groups are never selected automatically; if included, the Trash preview highlights them with a warning and requires explicit confirmation. At least one copy in every group is always kept in the source folder (enforced both in the UI and in the move plan).
6. Click **Preview move to Trash…**, tick the confirmation checkbox, and click **Move to Trash** to move the selected copies in batches (with retries, cancel, and automatic re-scan) straight into the same account's **Trash** folder (`specialUse: "trash"`). They stay recoverable until you empty Trash.

### 3. Export a Single Folder Index to CSV

1. Right-click a single folder and select **MailFolder Compare → Export message index**.
2. Choose a delimiter (semicolon by default; comma or tab optional) and click **Save CSV…**.
3. Default filename: `<Account>_<Folder>_<YYYYMMDD-HHmm>.csv` (local time). Exports 12 metadata columns (`account`, `folder`, `message_id`, `subject`, `from`, `to`, `cc`, `date_utc`, `size_bytes`, `read`, `flagged`, `has_attachments`) without Bcc, message bodies, or attachment files.
4. For IMAP accounts, attachment inspection (`messages.listAttachments`) runs only while Thunderbird reports offline mode to avoid triggering downloads; while online, `has_attachments` is recorded as `unknown`.

## Understanding Comparison Results

| Label | Meaning |
| --- | --- |
| Matching pairs | Normalized Message-ID, sender address, subject, and sent second (UTC) match. If both subjects are empty, message sizes must be known, positive, and equal. |
| Found only in source / target | No matching entry was found on the opposite side. |
| Extra copies | Additional copies of an already matched pair on one side. Shown only when present. |
| Uncertain matches | Same Message-ID with differing/incomplete metadata, or matching metadata with a missing/different ID. Counts groups, not pairs. |
| Possible duplicates | Repeated Message-ID or matching metadata without ID within one folder. Supplementary hint that overlaps with the other categories. |

Gmail note: Labels can make the same message appear in multiple folders. Always compare corresponding folders individually.

## Privacy & Permissions

- **Local-only processing:** No external servers, no cloud services, no telemetry, no ads, no stored credentials.
- **CSV formula protection:** Values that spreadsheet software could interpret as formulas are prefixed with an apostrophe.
- **Minimal permissions:**
  - `menus` – Folder-pane context menu items
  - `accountsRead` – List accounts, folders, and Trash folder (`specialUse: "trash"`)
  - `messagesRead` – Read message metadata and verify content/attachments for duplicate candidates
  - `downloads` – Open the local Save dialog for CSV exports and track completion
  - `messagesMove` *(optional)* – Requested only after explicit user confirmation for `messages.copy` (diff sync) or `messages.move` (moving duplicates to Trash).
- **No `messagesDelete`:** The extension never calls `messages.delete` and cannot permanently delete email messages.

## Development, Tests & Build

- `src/` – Manifest V3 extension, background script, export, compare, report, sync, and duplicate modules plus localized strings (`_locales/de`, `_locales/en`).
- `tests/` – Automated Node.js tests using synthetic data and mocked Thunderbird APIs. The extension itself has no runtime dependencies outside Thunderbird.
- `dist/` – Locally built `.xpi` packages (excluded via `.gitignore`).

```sh
node --test --test-isolation=none tests/*.test.mjs
mkdir -p dist
(cd src && python3 -m zipfile -c ../dist/MailFolderCompare-1.1.0.xpi manifest.json background.js export.html export.js csv.mjs index.mjs compare.html compare.css compare.js compare.mjs report.mjs sync.mjs duplicates.html duplicates.js duplicates.mjs icons _locales)
python3 -m zipfile -t dist/MailFolderCompare-1.1.0.xpi
```

---

[Deutsche README](README.de.md) · [Thunderbird Add-ons](https://addons.thunderbird.net/addon/mailfolder-compare/) · [tabbert.dev](https://tabbert.dev) · [Roadmap](ROADMAP.md) · [Changelog](CHANGELOG.md) · [ATN Submission & Privacy](docs/ATN.md) · [Development Guidelines](AGENTS.md) · [MPL 2.0](LICENSE)
