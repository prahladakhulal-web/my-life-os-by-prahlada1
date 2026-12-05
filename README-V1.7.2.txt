MY LIFE OS V1.7.2 — SALES CUSTOMER & HISTORY SEARCH FIX

This is a focused correction on top of V1.7.1. The existing design, Firebase project, owner UID, collection path, and current modules are preserved.

Changes:
- Added an optional Customer Name field to the existing Sales form. Leave blank for walk-in/unknown buyers.
- Save the sales customer name into the existing record and activity snapshot.
- Show the buyer name in Home search results and All History details.
- Strengthened All History search to inspect event snapshots, before/after snapshots, and the linked current record.
- Search includes customer, phone, model, item, issue, notes, status, event details, and record ID.
- Added visible matching-result count and clearer no-results message.
- Added input/search/change event handling for History search.
- Bumped the service-worker cache to V1.7.2.

Preserved:
- Existing MY LIFE OS layout and colors.
- Firebase project configuration, owner UID, and users/{owner}/v1records collection.
- Existing repair, sales, status, All History, Recycle Bin, restore, and audit-log behavior.
- No existing records are deleted or migrated. Older sales records will show no customer name unless edited and saved with one.

Deployment:
1. Back up the current GitHub files.
2. Replace index.html, app.js, and sw.js in the existing repository.
3. Keep manifest.webmanifest and icon files unchanged.
4. Commit changes, then reload the app (hard refresh on desktop; close/reopen or refresh on mobile).

Validation: JavaScript syntax, HTML IDs, version/cache references, and isolated search cases checked. Live Firebase testing is still required.
