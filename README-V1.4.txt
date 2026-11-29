MY LIFE OS V1.4 — DELETE & RECYCLE BIN

This update is based on the V1.3 All History package.
It keeps the existing Firebase project, owner account, and v1records collection.

Included:
- Recycle Bin: move a repair/sale record out of active search without deleting it.
- Restore: return a trashed record to active search.
- Permanent Delete: owner-only UI action, requires confirmation and typing DELETE.
- Audit log: retains action type, target record ID, actor UID, and event time.
- Privacy on permanent delete: related activity snapshots/before/after details are redacted; the audit metadata remains.
- All History filters include moved to trash, restored, and permanently deleted.

Upload to the existing GitHub repository root and replace:
  index.html
  app.js
  sw.js

Keep the existing manifest.webmanifest, icon-192.png, icon-512.png, and LICENSE/README files.
Commit the changes and wait for GitHub Pages deployment.

Important:
1. Back up your current V1.3 ZIP before updating.
2. Test with a dummy record first.
3. Recycle Bin uses a Firestore document update. Permanent Delete uses a Firestore document delete.
4. If Firebase Security Rules do not allow deleting documents under users/{owner}/v1records, permanent delete will fail safely. Do not loosen rules blindly; review the current rules first.
5. The client checks the signed-in UID against the configured owner UID. True security is enforced by Firestore Security Rules, not by the UI alone.
6. Existing V1.2/V1.3 records remain in the same collection. No collection migration is required.
7. Permanent Delete removes the record document and redacts its related activity details, but retains a minimal audit event.
