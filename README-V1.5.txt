MY LIFE OS V1.5 — UNDO CANCEL
Based on the supplied V1.4 Delete & Recycle Bin release.

Upload index.html, app.js, sw.js to the existing GitHub repository root.
Keep the manifest, icons and other existing files. Keep a V1.4 backup.
Close/reload older app tabs after deployment. The shell cache is now V1.5.

Find a cancelled repair or sale via Home Search, or All History / cancellation filter.
Click Undo Cancel and confirm. The record becomes active again (same ID and details).
The original cancellation is retained, and a new undo_cancelled audit event is written
atomically with the record update. The history filter includes undo cancellation.
Legacy cancellation details are backfilled only from available record data;
unknown cancellation times are explicitly labelled unknown.
Recycle Bin restore remains separate: a cancelled item restored from trash stays
cancelled until Undo Cancel is selected. Permanently deleted items cannot be restored.
The existing Firebase configuration, owner UID and collection path are unchanged.

Tests: Node JavaScript syntax checks and Chromium UI tests with an in-memory mock
Firebase SDK (legacy cancellation, existing audit event, history filter, trash restore,
stale revision rejection). Live Firebase permissions and GitHub Pages deployment
are not verified. Test on dummy records before real customer records.
